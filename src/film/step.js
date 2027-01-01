// Turns the text of a STEP file into triangles, lengths in mm.
export function readStep(o, bytes) { const r = o.ReadStepFile(bytes, { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: 0.01, angularDeflection: 0.2 }); return r.success && r.meshes.length ? r : null; }
