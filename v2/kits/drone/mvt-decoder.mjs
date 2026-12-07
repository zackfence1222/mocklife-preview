/**
 * Zero-dependency strict TypeScript Mapbox Vector Tile v2 (MVT) & Protobuf wire decoder.
 * Decodes OpenFreeMap / OpenMapTiles `building` (Polygon) and `transportation` (LineString)
 * layers directly in the browser without any external npm/bundler dependency.
 */
const textDecoder = new TextDecoder('utf-8');
class ProtobufReader {
    buf;
    pos = 0;
    view;
    constructor(buf) {
        this.buf = buf;
        this.view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    readVarint() {
        let result = 0;
        let shift = 0;
        while (this.pos < this.buf.length) {
            const byte = this.buf[this.pos++] ?? 0;
            if (shift < 28) {
                result |= (byte & 0x7f) << shift;
            }
            else {
                result += (byte & 0x7f) * Math.pow(2, shift);
            }
            if ((byte & 0x80) === 0)
                return result >>> 0;
            shift += 7;
        }
        return result >>> 0;
    }
    readSVarint() {
        const n = this.readVarint();
        return (n >>> 1) ^ -(n & 1);
    }
    readSignedInt64() {
        let low = 0;
        let high = 0;
        let shift = 0;
        while (this.pos < this.buf.length && shift < 64) {
            const byte = this.buf[this.pos++] ?? 0;
            const val = byte & 0x7f;
            if (shift < 28) {
                low |= val << shift;
            }
            else if (shift === 28) {
                low |= (val & 0x0f) << 28;
                high |= val >>> 4;
            }
            else {
                high |= val << (shift - 32);
            }
            if ((byte & 0x80) === 0)
                break;
            shift += 7;
        }
        if (high & 0x80000000) {
            return -((~high >>> 0) * 4294967296 + (~low >>> 0) + 1);
        }
        return high * 4294967296 + (low >>> 0);
    }
    readFloat() {
        const val = this.view.getFloat32(this.pos, true);
        this.pos += 4;
        return val;
    }
    readDouble() {
        const val = this.view.getFloat64(this.pos, true);
        this.pos += 8;
        return val;
    }
    readString() {
        const len = this.readVarint();
        const slice = this.buf.subarray(this.pos, this.pos + len);
        this.pos += len;
        return textDecoder.decode(slice);
    }
    readPackedVarints() {
        const len = this.readVarint();
        const end = Math.min(this.buf.length, this.pos + len);
        const out = [];
        while (this.pos < end) {
            out.push(this.readVarint());
        }
        return out;
    }
    skip(wireType) {
        if (wireType === 0) {
            this.readVarint();
        }
        else if (wireType === 1) {
            this.pos += 8;
        }
        else if (wireType === 2) {
            const len = this.readVarint();
            this.pos += len;
        }
        else if (wireType === 5) {
            this.pos += 4;
        }
        else {
            throw new Error(`Unsupported protobuf wire type: ${wireType}`);
        }
    }
}
function decodeValue(reader, end) {
    let value = '';
    while (reader.pos < end) {
        const tag = reader.readVarint();
        const field = tag >>> 3;
        const wire = tag & 7;
        if (field === 1 && wire === 2) {
            value = reader.readString();
        }
        else if (field === 2 && wire === 5) {
            value = reader.readFloat();
        }
        else if (field === 3 && wire === 1) {
            value = reader.readDouble();
        }
        else if (field === 4 && wire === 0) {
            value = reader.readSignedInt64();
        }
        else if (field === 5 && wire === 0) {
            value = reader.readVarint();
        }
        else if (field === 6 && wire === 0) {
            value = reader.readSVarint();
        }
        else if (field === 7 && wire === 0) {
            value = reader.readVarint() !== 0;
        }
        else {
            reader.skip(wire);
        }
    }
    return value;
}
function decodeGeometryCommands(cmds) {
    const rings = [];
    let ring = null;
    let x = 0;
    let y = 0;
    let i = 0;
    while (i < cmds.length) {
        const cmdInt = cmds[i++] ?? 0;
        const cmd = cmdInt & 0x7;
        const count = cmdInt >>> 3;
        if (cmd === 1 || cmd === 2) {
            for (let k = 0; k < count; k++) {
                if (i + 1 >= cmds.length)
                    break;
                const dxRaw = cmds[i++] ?? 0;
                const dyRaw = cmds[i++] ?? 0;
                x += (dxRaw >>> 1) ^ -(dxRaw & 1);
                y += (dyRaw >>> 1) ^ -(dyRaw & 1);
                if (cmd === 1) {
                    if (ring && ring.length > 0)
                        rings.push(ring);
                    ring = [{ x, y }];
                }
                else if (ring) {
                    ring.push({ x, y });
                }
            }
        }
        else if (cmd === 7) {
            if (ring && ring.length > 0) {
                const first = ring[0];
                if (first)
                    ring.push({ x: first.x, y: first.y });
            }
        }
    }
    if (ring && ring.length > 0)
        rings.push(ring);
    return rings;
}
function decodeRawFeature(reader, end) {
    let type = 0;
    const tags = [];
    const geometry = [];
    while (reader.pos < end) {
        const tag = reader.readVarint();
        const field = tag >>> 3;
        const wire = tag & 7;
        if (field === 2 && wire === 2) {
            tags.push(...reader.readPackedVarints());
        }
        else if (field === 2 && wire === 0) {
            tags.push(reader.readVarint());
        }
        else if (field === 3 && wire === 0) {
            type = reader.readVarint();
        }
        else if (field === 4 && wire === 2) {
            geometry.push(...reader.readPackedVarints());
        }
        else if (field === 4 && wire === 0) {
            geometry.push(reader.readVarint());
        }
        else {
            reader.skip(wire);
        }
    }
    return { type, tags, geometry };
}
function decodeLayer(reader, end, layerFilter) {
    let name = '';
    let extent = 4096;
    const keys = [];
    const values = [];
    const rawFeatures = [];
    while (reader.pos < end) {
        const tag = reader.readVarint();
        const field = tag >>> 3;
        const wire = tag & 7;
        if (field === 1 && wire === 2) {
            name = reader.readString();
        }
        else if (field === 2 && wire === 2) {
            const len = reader.readVarint();
            const fEnd = Math.min(end, reader.pos + len);
            rawFeatures.push(decodeRawFeature(reader, fEnd));
            reader.pos = fEnd;
        }
        else if (field === 3 && wire === 2) {
            keys.push(reader.readString());
        }
        else if (field === 4 && wire === 2) {
            const len = reader.readVarint();
            const vEnd = Math.min(end, reader.pos + len);
            values.push(decodeValue(reader, vEnd));
            reader.pos = vEnd;
        }
        else if (field === 5 && wire === 0) {
            extent = reader.readVarint();
        }
        else {
            reader.skip(wire);
        }
    }
    if (!name || (layerFilter && !layerFilter.has(name))) {
        return null;
    }
    const features = [];
    for (const raw of rawFeatures) {
        if (raw.type !== 2 && raw.type !== 3)
            continue;
        const props = {};
        for (let i = 0; i + 1 < raw.tags.length; i += 2) {
            const keyIdx = raw.tags[i];
            const valIdx = raw.tags[i + 1];
            if (keyIdx === undefined || valIdx === undefined)
                continue;
            const k = keys[keyIdx];
            const v = values[valIdx];
            if (k !== undefined && v !== undefined) {
                props[k] = v;
            }
        }
        features.push({
            type: raw.type,
            properties: props,
            geometry: decodeGeometryCommands(raw.geometry),
        });
    }
    return { name, extent, features };
}
export function decodeMvtTile(bytes, layerFilter) {
    const reader = new ProtobufReader(bytes);
    const layers = {};
    const end = bytes.length;
    while (reader.pos < end) {
        const tag = reader.readVarint();
        const field = tag >>> 3;
        const wire = tag & 7;
        if (field === 3 && wire === 2) {
            const len = reader.readVarint();
            const layerEnd = Math.min(end, reader.pos + len);
            const layer = decodeLayer(reader, layerEnd, layerFilter);
            reader.pos = layerEnd;
            if (layer) {
                layers[layer.name] = layer;
            }
        }
        else {
            reader.skip(wire);
        }
    }
    return { layers };
}
