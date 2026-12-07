/**
 * Web Mercator (EPSG:3857) <-> Local Tangent Metric XZ projection for whole-city aerial flight.
 * Uses WGS-84 equatorial circumference scaled by cos(originLat) so 1 unit == 1 real meter near origin.
 */
const EARTH_CIRC_M = 40075016.68557849;
export function lonToMx(lon) {
    return (lon + 180.0) / 360.0;
}
export function latToMy(lat) {
    const rad = (lat * Math.PI) / 180.0;
    return (1.0 - Math.asinh(Math.tan(rad)) / Math.PI) / 2.0;
}
export function mxToLon(mx) {
    return mx * 360.0 - 180.0;
}
export function myToLat(my) {
    const n = Math.PI - 2.0 * Math.PI * my;
    return (180.0 / Math.PI) * Math.atan(Math.sinh(n));
}
export class LocalGeoProjection {
    originLat = 0;
    originLon = 0;
    originMx = 0.5;
    originMy = 0.5;
    metersPerWorld = EARTH_CIRC_M;
    constructor(originLat, originLon) {
        this.setOrigin(originLat, originLon);
    }
    setOrigin(lat, lon) {
        this.originLat = lat;
        this.originLon = lon;
        this.originMx = lonToMx(lon);
        this.originMy = latToMy(lat);
        this.metersPerWorld = EARTH_CIRC_M * Math.cos((lat * Math.PI) / 180);
    }
    llToXZ(lat, lon) {
        const mx = lonToMx(lon);
        const my = latToMy(lat);
        return {
            x: (mx - this.originMx) * this.metersPerWorld,
            z: (my - this.originMy) * this.metersPerWorld,
        };
    }
    xzToLL(x, z) {
        const mx = this.originMx + x / this.metersPerWorld;
        const my = this.originMy + z / this.metersPerWorld;
        return {
            lat: myToLat(my),
            lon: mxToLon(mx),
        };
    }
    xzToTile(x, z, zoom) {
        const n = 1 << zoom;
        const mx = this.originMx + x / this.metersPerWorld;
        const my = this.originMy + z / this.metersPerWorld;
        return {
            tx: Math.floor(mx * n),
            ty: Math.floor(my * n),
        };
    }
    tileBoundsXZ(zoom, tx, ty) {
        const n = 1 << zoom;
        const x0 = (tx / n - this.originMx) * this.metersPerWorld;
        const x1 = ((tx + 1) / n - this.originMx) * this.metersPerWorld;
        const z0 = (ty / n - this.originMy) * this.metersPerWorld;
        const z1 = ((ty + 1) / n - this.originMy) * this.metersPerWorld;
        return { x0, x1, z0, z1, width: x1 - x0, depth: z1 - z0 };
    }
}
