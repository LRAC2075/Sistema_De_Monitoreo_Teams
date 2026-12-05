// frontend/src/components/meetings/ImportCsvModal.tsx
import { useRef, useState } from "react";

const API = "http://localhost:8000";

interface ImportError {
  row: number;
  message: string;
}

interface ImportResult {
  created: number;
  updated: number;
  errors: ImportError[];
}

interface Props {
  onClose: () => void;
  onImported: () => void;
}

function parsePreview(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(cur); cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out;
  };
  return {
    headers: parseLine(lines[0]),
    rows: lines.slice(1, 6).map(parseLine),
  };
}

export function ImportCsvModal({ onClose, onImported }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    if (!f.name.endsWith(".csv")) {
      setError("El archivo debe ser .csv");
      return;
    }
    setFile(f);
    setError(null);
    setResult(null);
    const reader = new FileReader();
    reader.onload = () => setPreview(parsePreview(String(reader.result ?? "")));
    reader.readAsText(f, "utf-8");
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const token = sessionStorage.getItem("smt_token") ?? "";
      const res = await fetch(`${API}/api/meetings/import`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      const data = (await res.json()) as ImportResult;
      setResult(data);
      if (data.created + data.updated > 0) onImported();
    } catch (e) {
      setError(String(e));
    } finally {
      setUploading(false);
    }
  };

  const downloadTemplate = async () => {
    const token = sessionStorage.getItem("smt_token") ?? "";
    const res = await fetch(`${API}/api/meetings/import/template`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "meetings_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="modal-overlay" onClick={onClose} />
      <div className="modal-panel">
        <button className="close-btn" onClick={onClose}>✕</button>
        <h2 style={{ marginTop: 0 }}>Importar reuniones (CSV)</h2>

        <button onClick={downloadTemplate} className="link-btn">
          ↓ Descargar plantilla
        </button>

        {!result && (
          <>
            <div
              className={`dropzone ${dragging ? "dragging" : ""} ${file ? "has-file" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".csv"
                style={{ display: "none" }}
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
              {file ? (
                <div>
                  <div style={{ fontSize: 32 }}>📄</div>
                  <div style={{ fontWeight: 600, marginTop: 8 }}>{file.name}</div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                    {(file.size / 1024).toFixed(1)} KB · clic para cambiar
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: 32 }}>📥</div>
                  <div style={{ fontWeight: 600, marginTop: 8 }}>
                    Arrastra tu CSV aquí o haz clic
                  </div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                    Columnas: nrc, teacher_name, course_name, scheduled_start, scheduled_end
                  </div>
                </div>
              )}
            </div>

            {preview && preview.rows.length > 0 && (
              <div className="preview-block">
                <div style={{ fontSize: 12, fontWeight: 600, color: "#334155", marginBottom: 8 }}>
                  Vista previa (primeras {preview.rows.length} filas)
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table className="preview-table">
                    <thead>
                      <tr>{preview.headers.map((h, i) => <th key={i}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {preview.rows.map((r, i) => (
                        <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {error && <div className="login-error" style={{ marginTop: 12 }}>{error}</div>}

            <div className="modal-actions">
              <button onClick={onClose}>Cancelar</button>
              <button className="primary" onClick={upload} disabled={!file || uploading}>
                {uploading ? "Importando..." : "Importar"}
              </button>
            </div>
          </>
        )}

        {result && (
          <>
            <div className="import-result">
              <div className="import-stat">
                <div className="import-stat-value" style={{ color: "#10b981" }}>{result.created}</div>
                <div className="import-stat-label">Creadas</div>
              </div>
              <div className="import-stat">
                <div className="import-stat-value" style={{ color: "#3b82f6" }}>{result.updated}</div>
                <div className="import-stat-label">Actualizadas</div>
              </div>
              <div className="import-stat">
                <div className="import-stat-value" style={{ color: "#ef4444" }}>{result.errors.length}</div>
                <div className="import-stat-label">Con errores</div>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#991b1b", marginBottom: 8 }}>
                  Errores por fila
                </div>
                <div style={{ maxHeight: 200, overflowY: "auto" }}>
                  {result.errors.map((e) => (
                    <div key={e.row} className="import-error-row">
                      <span className="import-error-row-num">Fila {e.row}</span>
                      <span>{e.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button className="primary" onClick={onClose}>Listo</button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
