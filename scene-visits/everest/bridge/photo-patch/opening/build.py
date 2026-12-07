"""Build the bridge's registered visual shell from the project-authored H3 still."""

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt


EYE = [-0.63, 2.35, 2.85]
FOCUS = [0.20, 0.942, 1.42]
FOV = 56
ASPECT = 1672 / 941


def frame():
    eye = np.array(EYE)
    direction = np.array(FOCUS) - eye
    direction /= np.linalg.norm(direction)
    right = np.cross(direction, [0, 1, 0])
    right /= np.linalg.norm(right)
    return eye, direction, right, np.cross(right, direction)


def subject_mask(disparity):
    rows, cols = disparity.shape
    mask = np.zeros((rows, cols), np.uint8)
    silhouette = [
        (.480,.075),(.505,.064),(.545,.070),(.567,.108),(.568,.137),
        (.602,.148),(.629,.169),(.647,.204),(.650,.224),(.679,.260),
        (.700,.300),(.699,.327),(.682,.347),(.651,.354),(.637,.392),
        (.631,.437),(.658,.512),(.671,.622),(.667,.696),(.647,.748),
        (.651,.835),(.657,.945),(.637,.985),(.580,.982),(.566,.950),
        (.580,.890),(.574,.824),(.565,.749),(.552,.671),(.538,.743),
        (.552,.807),(.548,.871),(.530,.903),(.488,.875),(.468,.825),
        (.475,.779),(.469,.708),(.486,.644),(.479,.583),(.482,.551),
        (.489,.492),(.492,.441),(.466,.461),(.448,.482),(.429,.478),
        (.415,.452),(.423,.411),(.435,.380),(.445,.344),(.459,.303),
        (.468,.271),(.467,.235),(.469,.196),(.482,.166),(.498,.147),
        (.491,.130),(.482,.107),
    ]
    polygon = np.round(np.array(silhouette)*[cols-1, rows-1]).astype(np.int32)
    cv2.fillPoly(mask,[polygon],255)
    # Keep the interrupted harness and loose lines out of the surface as well.
    for line in [
        [(0.682,.314),(.814,.606),(.838,.637)],
        [(.443,.456),(.420,.523),(.379,.666)],
        [(.329,.230),(.363,.334),(.431,.437)],
        [(.264,.224),(.280,.306),(.310,.434),(.369,.651)],
    ]:
        cv2.polylines(mask,[np.round(np.array(line)*[cols,rows]).astype(np.int32)],False,255,9)
    ladder = np.round(np.array([(.274,.301),(.352,.302),(.507,.704),(.503,.745),(.408,.785),(.370,.681)])*[cols,rows]).astype(np.int32)
    cv2.fillPoly(mask,[ladder],255)
    return cv2.dilate(mask, np.ones((9,9),np.uint8))


def build(still, depth, output):
    original = np.asarray(Image.open(still).convert("RGB"))
    disparity = np.load(depth).astype(np.float32)
    if disparity.shape != original.shape[:2]:
        raise ValueError("Still and disparity dimensions must agree.")
    rows, cols = disparity.shape
    y, x = np.mgrid[0:rows, 0:cols].astype(np.float32)
    x /= cols-1
    y /= rows-1
    cut = subject_mask(disparity)
    fill_rgb = cv2.inpaint(original,cut,7,cv2.INPAINT_TELEA)
    # The projected patch records inferred appearance only. Excluded actors,
    # hardware and contact surfaces are independently rendered in 3D.
    photo = Image.fromarray(fill_rgb)
    output.mkdir(parents=True,exist_ok=True)
    photo.save(output/"albedo.webp",quality=94,method=6)

    u = np.linspace(0,1,485)
    v = np.linspace(0,1,274)
    grid_x,grid_y = np.meshgrid(u,v)
    samples = cv2.remap(disparity,np.float32(grid_x*(cols-1)),np.float32(grid_y*(rows-1)),cv2.INTER_LINEAR)
    hidden = cv2.remap(cut,np.float32(grid_x*(cols-1)),np.float32(grid_y*(rows-1)),cv2.INTER_NEAREST)>0
    eye,direction,right,up = frame()
    vertical = np.tan(np.deg2rad(FOV)*.5)
    rays = direction + ((grid_x-.5)*2*vertical*ASPECT)[...,None]*right + ((.5-grid_y)*2*vertical)[...,None]*up
    # The two ladder ends anchor its observed disparity to the physical bridge.
    near = np.median(disparity[int(rows*.72):int(rows*.75),int(cols*.43):int(cols*.47)])
    far = np.median(disparity[int(rows*.30):int(rows*.33),int(cols*.30):int(cols*.33)])
    near_z = (np.array([0,.31,1.54])-eye)@direction
    far_z = (np.array([0,-.02,-1.54])-eye)@direction
    scale = (1/near_z-1/far_z)/(near-far)
    bias = 1/far_z-scale*far
    projected = 1/np.maximum(.035, samples*scale+bias)
    projected = np.clip(projected,1.0,28.0)
    points = eye + rays*projected[...,None]

    lateral,_,longitudinal = points.transpose(2,0,1)
    sky = (grid_y < np.interp(grid_x,[0,.17,.20,.249,.278,.327,.349,.405,.43,1],[0,0,.019,.058,.033,.021,.045,.023,0,0])) & (samples < .22)
    # Preserve physical foot support and ladder geometry around the route axis.
    route = (abs(lateral) < .43)&(longitudinal > -2.55)&(longitudinal < 3.1)
    valid = (~hidden)&(~sky)&(~route)
    indices = []
    for dy,dx in [(0,0),(1,1)]:
        first=np.arange(grid_x.size,dtype=np.uint32).reshape(grid_x.shape)
        one=first[dy:dy+len(v)-1,dx:dx+len(u)-1]
        two=first[:len(v)-1,1:] if dy==0 else first[1:,:len(u)-1]
        three=first[1:,:len(u)-1] if dy==0 else first[:len(v)-1,1:]
        tri=np.stack([one,two,three],axis=2).reshape(-1,3)
        fits=valid.ravel()[tri].all(axis=1)
        lengths=projected.ravel()[tri]
        contiguous=(lengths.max(axis=1)-lengths.min(axis=1)) < (.19+lengths.mean(axis=1)*.10)
        indices.append(tri[fits&contiguous])
    faces = np.concatenate(indices).astype("<u4")
    coverage = np.zeros_like(grid_x,dtype=np.uint8)
    coverage.ravel()[faces] = 1
    support = np.pad(coverage,1)
    distance = distance_transform_edt(support)[1:-1,1:-1]
    rows_distance=np.minimum(np.arange(coverage.shape[0]),np.arange(coverage.shape[0])[::-1])[:,None]
    cols_distance=np.minimum(np.arange(coverage.shape[1]),np.arange(coverage.shape[1])[::-1])[None,:]
    fade=np.minimum(1,np.minimum(np.minimum(rows_distance,cols_distance)/34,distance/11))
    mask = np.uint8(255*np.clip(fade,0,1)**2*(3-2*np.clip(fade,0,1)))
    Image.fromarray(mask).save(output/"edge.webp",lossless=True)
    used=np.unique(faces)
    packed=np.concatenate([points.reshape(-1,3),grid_x.reshape(-1,1),1-grid_y.reshape(-1,1)],axis=1)[used].astype("<f4")
    packed.tofile(output/"vertices.bin")
    np.searchsorted(used,faces).astype("<u4").tofile(output/"indices.bin")
    solid = mask.ravel()[faces.reshape(-1,3)].min(axis=1) >= 250
    np.searchsorted(used,faces.reshape(-1,3)[solid].ravel()).astype("<u4").tofile(output/"opaque.bin")
    print(f"H3 visual patch: {len(packed):,} vertices, {len(faces):,} triangles, anchors {near_z:.3f} m / {far_z:.3f} m")


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("still",type=Path)
    parser.add_argument("disparity",type=Path)
    parser.add_argument("--output",type=Path,default=Path(__file__).parent)
    args=parser.parse_args()
    build(args.still,args.disparity,args.output)
