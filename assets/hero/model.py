"""Writes the patches of a bake as raw.glb: python model.py folder raw.glb"""
import json
import struct
import sys
import numpy as np

d = np.load(sys.argv[1] + "/patches.npz"); v, uv, q = d["v"], d["uv"], d["quads"]
# As on the web: y up, z towards the camera.
p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype("<f4"); uv = uv.astype("<f4")
i = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype("<u2").ravel(); assert len(p) < 65536
b = p.tobytes() + uv.tobytes() + i.tobytes(); a1, a2 = p.nbytes, p.nbytes + uv.nbytes; b += b"\0" * (-len(b) % 4)
g = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "Aisle"}], "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "TEXCOORD_0": 1}, "indices": 2}]}],
     "buffers": [{"byteLength": len(b)}], "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": p.nbytes, "target": 34962}, {"buffer": 0, "byteOffset": a1, "byteLength": uv.nbytes, "target": 34962}, {"buffer": 0, "byteOffset": a2, "byteLength": i.nbytes, "target": 34963}],
     "accessors": [{"bufferView": 0, "componentType": 5126, "count": len(p), "type": "VEC3", "min": p.min(0).tolist(), "max": p.max(0).tolist()}, {"bufferView": 1, "componentType": 5126, "count": len(p), "type": "VEC2"}, {"bufferView": 2, "componentType": 5123, "count": len(i), "type": "SCALAR"}]}
j = json.dumps(g).encode(); j += b" " * (-len(j) % 4)
open(sys.argv[2], "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(b)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(b), b"BIN\0") + b)
print(len(p), "points", len(i) // 3, "triangles", p.min(0).round(2), p.max(0).round(2))
