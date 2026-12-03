export interface StlMesh {
  positions: Float32Array;
  indices: Uint32Array;
}

export function meshToStl(mesh: StlMesh): ArrayBuffer {
  const tris = mesh.indices.length / 3;
  const buf = new ArrayBuffer(84 + tris * 50);
  const view = new DataView(buf);
  const enc = new TextEncoder();
  const head = enc.encode("Mil Circ Printer MIL-DTL-38999 Series III");
  new Uint8Array(buf, 0, 80).set(head.subarray(0, 80));
  view.setUint32(80, tris, true);
  const p = mesh.positions;
  const id = mesh.indices;
  let o = 84;
  for (let i = 0; i < tris; i++) {
    const a = id[i * 3] * 3;
    const b = id[i * 3 + 1] * 3;
    const c = id[i * 3 + 2] * 3;
    const ax = p[a];
    const ay = p[a + 1];
    const az = p[a + 2];
    const bx = p[b];
    const by = p[b + 1];
    const bz = p[b + 2];
    const cx = p[c];
    const cy = p[c + 1];
    const cz = p[c + 2];
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    let ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    let nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    view.setFloat32(o, nx, true);
    o += 4;
    view.setFloat32(o, ny, true);
    o += 4;
    view.setFloat32(o, nz, true);
    o += 4;
    const verts = [ax, ay, az, bx, by, bz, cx, cy, cz];
    for (const n of verts) {
      view.setFloat32(o, n, true);
      o += 4;
    }
    view.setUint16(o, 0, true);
    o += 2;
  }
  return buf;
}

export function downloadBlob(filename: string, data: Blob) {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
