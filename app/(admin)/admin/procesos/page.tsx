// app/(admin)/admin/procesos/page.tsx
"use client";
export const dynamic = "force-dynamic";
import { useCallback, useEffect, useState } from "react";
import {
    Table, TableBody, TableCell, TableHead,
    TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw, Loader2, AlertCircle, Download } from "lucide-react";
import {
    getProcesos, descargarBpmn, getBpmnXml,
    InstanciaProcesoDto, PasoProcesoDto,
} from "@/lib/admin";

import DiagramaBpmn from "@/components/procesos/DiagramaBpmn";
import { colorearBpmn } from "@/lib/bpmnColor";

const ESTADO_STYLES: Record<string, string> = {
    COMPLETADO: "bg-emerald-100 text-emerald-700 border-emerald-200",
    COMPENSADO: "bg-amber-100 text-amber-700 border-amber-200",
    RECHAZADO: "bg-red-100 text-red-600 border-red-200",
    FALLIDO: "bg-red-100 text-red-600 border-red-200",
    REPETIDO: "bg-sky-100 text-sky-700 border-sky-200",
};

const PASO_STYLES: Record<string, string> = {
    OK: "bg-emerald-100 text-emerald-700 border-emerald-200",
    ERROR: "bg-red-100 text-red-600 border-red-200",
    COMPENSADO: "bg-amber-100 text-amber-700 border-amber-200",
    OMITIDO: "bg-gray-100 text-gray-500 border-gray-200",
};

const LEYENDA = [
    { color: "bg-emerald-300", texto: "Correcto" },
    { color: "bg-amber-300", texto: "Procesando / compensado" },
    { color: "bg-red-300", texto: "Error" },
    { color: "bg-gray-300", texto: "Sin proveedores / sin registro / omitido" },
    { color: "bg-gray-100 border border-gray-300", texto: "Atenuado: no se ejecutó" },
];

const PASOS_SYNC = [
    { clave: "ESB-VALIDATE", titulo: "Validate", sub: "Validar" },
    { clave: "ESB-IDEMPOTENCIA", titulo: "Idempotencia", sub: "¿Repetida?" },
    { clave: "ESB-SPLIT", titulo: "Split", sub: "Reservar" },
    { clave: "ESB-ENRICH", titulo: "Enrich", sub: "+ reservaId" },
    { clave: "ESB-OPERATE", titulo: "Operate", sub: "Cobrar pago" },
    { clave: "ESB-ROUTE", titulo: "Route", sub: "¿Verificado?" },
    { clave: "ESB-PUBLISH", titulo: "Publish", sub: "A RabbitMQ" },
];

type Colores = { fill: string; stroke: string; text: string };

const C_OK: Colores = { fill: "#d1fae5", stroke: "#10b981", text: "#065f46" };
const C_ERROR: Colores = { fill: "#fee2e2", stroke: "#ef4444", text: "#991b1b" };
const C_COMP: Colores = { fill: "#fef3c7", stroke: "#f59e0b", text: "#92400e" };
const C_INFO: Colores = { fill: "#e0f2fe", stroke: "#0ea5e9", text: "#075985" };
const C_GRIS: Colores = { fill: "#f3f4f6", stroke: "#9ca3af", text: "#4b5563" };
const C_VACIO: Colores = { fill: "#ffffff", stroke: "#d1d5db", text: "#9ca3af" };

function coloresPaso(estado?: string): Colores {
    switch (estado) {
        case "OK": return C_OK;
        case "ERROR": return C_ERROR;
        case "COMPENSADO": return C_COMP;
        case "OMITIDO": return C_GRIS;
        default: return C_VACIO;
    }
}

function coloresAsync(valor?: string): Colores {
    switch (valor) {
        case "REGISTRADA":
        case "ENTREGADA": return C_OK;
        case "FALLIDA": return C_ERROR;
        case "EN_PROCESO": return C_COMP;
        case "SIN_FALLOS": return C_INFO;
        case "SIN_REGISTRO":
        case "SIN_ORDENES": return C_GRIS;
        default: return C_VACIO;
    }
}

const ASYNC_LABELS: Record<string, string> = {
    REGISTRADA: "Registrada",
    ENTREGADA: "Entregada",
    FALLIDA: "Fallida",
    EN_PROCESO: "En proceso",
    SIN_FALLOS: "Sin fallos pendientes",
    SIN_REGISTRO: "Sin registro",
    SIN_ORDENES: "Sin órdenes",
    NO_APLICA: "No aplica",
};

function formatearFecha(f: string) {
    return f ? new Date(f).toLocaleString("es-PE") : "—";
}

// ── Diagrama del proceso (SVG, respaldo si el BPMN no carga) ─
function Diagrama({ inst }: { inst: InstanciaProcesoDto | null }) {
    const pasoDe = (clave: string): PasoProcesoDto | undefined => {
        const lista = inst?.pasos.filter((p) => p.paso === clave) ?? [];
        return lista[lista.length - 1];
    };

    const BOX_W = 100, GAP = 18, X0 = 40, Y = 55, H = 76;
    const cxPublish = X0 + 6 * (BOX_W + GAP) + BOX_W / 2;

    const coreo = inst?.coreografia;
    // El campo "proveedores" lo agrega el backend (módulo B2B)
    const valorProveedores = (coreo as { proveedores?: string } | undefined)?.proveedores;
    const cRabbit: Colores = !inst || !pasoDe("ESB-PUBLISH")
        ? C_VACIO
        : coreo?.brokerFallo ? C_ERROR : C_OK;

    const suscriptores = [
        { cx: cxPublish - 260, titulo: "Notificaciones", valor: coreo?.notificaciones, c: coloresAsync(coreo?.notificaciones) },
        { cx: cxPublish - 130, titulo: "Auditoría", valor: coreo?.auditoria, c: coloresAsync(coreo?.auditoria) },
        { cx: cxPublish, titulo: "Proveedores B2B", valor: valorProveedores, c: coloresAsync(valorProveedores) },
    ];

    return (
        <svg viewBox="0 0 900 335" className="w-full h-auto">
            <defs>
                <marker id="flecha" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 z" fill="#9ca3af" />
                </marker>
            </defs>

            {/* Carril síncrono */}
            <rect x="8" y="14" width="884" height="158" rx="10" fill="#fff7f2" stroke="#f1d9cc" />
            <text x="20" y="32" fontSize="11" fontWeight="700" fill="#b8532e">
                ORQUESTACIÓN · síncrono (el cliente espera)
            </text>

            {PASOS_SYNC.map((p, i) => {
                const x = X0 + i * (BOX_W + GAP);
                const cx = x + BOX_W / 2;
                const cy = Y + H / 2;
                const paso = pasoDe(p.clave);
                const c = coloresPaso(paso?.estado);
                return (
                    <g key={p.clave}>
                        {i > 0 && (
                            <line x1={x - GAP} y1={cy} x2={x} y2={cy}
                                stroke="#9ca3af" strokeWidth="1.5" markerEnd="url(#flecha)" />
                        )}
                        {p.clave === "ESB-ROUTE" ? (
                            <polygon
                                points={`${cx},${Y} ${x + BOX_W},${cy} ${cx},${Y + H} ${x},${cy}`}
                                fill={c.fill} stroke={c.stroke} strokeWidth="1.5" />
                        ) : (
                            <rect x={x} y={Y} width={BOX_W} height={H} rx="8"
                                fill={c.fill} stroke={c.stroke} strokeWidth="1.5" />
                        )}
                        <text x={cx} y={cy - 3} textAnchor="middle" fontSize="11" fontWeight="700" fill={c.text}>
                            {p.titulo}
                        </text>
                        <text x={cx} y={cy + 12} textAnchor="middle" fontSize="9" fill={c.text}>
                            {p.sub}
                        </text>
                        {paso && (
                            <text x={cx} y={Y + H + 16} textAnchor="middle" fontSize="10" fill="#6b7280">
                                {paso.duracionMs} ms
                            </text>
                        )}
                    </g>
                );
            })}

            {/* Carril asíncrono */}
            <rect x="8" y="182" width="884" height="146" rx="10" fill="#f3f8ff" stroke="#d6e4f5" />
            <text x="20" y="200" fontSize="11" fontWeight="700" fill="#2563a8">
                COREOGRAFÍA · asíncrono (cada suscriptor reacciona solo)
            </text>

            <line x1={cxPublish} y1={Y + H} x2={cxPublish} y2={212}
                stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#flecha)" />

            <rect x={cxPublish - 50} y="212" width="100" height="36" rx="8"
                fill={cRabbit.fill} stroke={cRabbit.stroke} strokeWidth="1.5" />
            <text x={cxPublish} y="234" textAnchor="middle" fontSize="11" fontWeight="700" fill={cRabbit.text}>
                RabbitMQ
            </text>

            {suscriptores.map((s) => (
                <g key={s.titulo}>
                    <line x1={cxPublish} y1="248" x2={s.cx} y2="268"
                        stroke="#9ca3af" strokeWidth="1.5" markerEnd="url(#flecha)" />
                    <rect x={s.cx - 55} y="270" width="110" height="46" rx="8"
                        fill={s.c.fill} stroke={s.c.stroke} strokeWidth="1.5" />
                    <text x={s.cx} y="289" textAnchor="middle" fontSize="11" fontWeight="700" fill={s.c.text}>
                        {s.titulo}
                    </text>
                    <text x={s.cx} y="304" textAnchor="middle" fontSize="9" fill={s.c.text}>
                        {s.valor ? ASYNC_LABELS[s.valor] ?? s.valor : "—"}
                    </text>
                </g>
            ))}
        </svg>
    );
}

export default function ProcesosAdminPage() {
    const [instancias, setInstancias] = useState<InstanciaProcesoDto[]>([]);
    const [seleccion, setSeleccion] = useState<string | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [descargando, setDescargando] = useState(false);
    const [bpmnFalla, setBpmnFalla] = useState(false);

    const cargar = useCallback(async () => {
        try {
            const data = await getProcesos();
            setInstancias(data);
            setError("");
        } catch {
            setError("Error al cargar los procesos");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargar();
        const t = setInterval(cargar, 10000);
        return () => clearInterval(t);
    }, [cargar]);

    async function bajarBpmn() {
        setDescargando(true);
        try {
            await descargarBpmn();
        } catch {
            setError("No se pudo descargar la definición BPMN");
        } finally {
            setDescargando(false);
        }
    }

    // Descarga el BPMN pintado con el estado de la instancia seleccionada
    async function bajarCaso() {
        if (!actual) return;
        setDescargando(true);
        try {
            const xml = colorearBpmn(await getBpmnXml(3), actual);
            const url = URL.createObjectURL(new Blob([xml], { type: "application/xml" }));
            const a = document.createElement("a");
            a.href = url;
            a.download = `reservar_y_pagar_${(actual.correlationId ?? actual.id).slice(0, 8)}_${actual.estado.toLowerCase()}.bpmn`;
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            setError("No se pudo descargar el BPMN de este caso");
        } finally {
            setDescargando(false);
        }
    }

    const actual = instancias.find((i) => i.id === seleccion) ?? instancias[0] ?? null;

    const total = instancias.length;
    const completados = instancias.filter((i) => i.estado === "COMPLETADO").length;
    const compensados = instancias.filter((i) => i.estado === "COMPENSADO").length;
    const conError = instancias.filter((i) => i.estado === "RECHAZADO" || i.estado === "FALLIDO").length;

    return (
        <div className="space-y-6">

            {/* Encabezado */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">Procesos</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        Cada reserva con pago es una instancia del proceso reservarYPagar. Aquí se ve paso a paso qué pasó.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={descargando || !actual} onClick={bajarCaso}>
                        <Download className="h-3.5 w-3.5 mr-1.5" />
                        Este caso (BPMN)
                    </Button>
                    <Button size="sm" variant="outline" disabled={descargando} onClick={bajarBpmn}>
                        {descargando
                            ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                            : <Download className="h-3.5 w-3.5 mr-1.5" />}
                        Definición BPMN
                    </Button>
                    <Button size="sm" variant="outline" onClick={cargar}>
                        <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Actualizar
                    </Button>
                </div>
            </div>

            {error && (
                <div className="flex items-center gap-2 text-red-600 text-sm p-3 bg-red-50 rounded-xl border border-red-200">
                    <AlertCircle className="h-4 w-4" /> {error}
                </div>
            )}

            {/* Resumen */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: "Instancias (últimas 50)", value: total, color: "text-gray-800" },
                    { label: "Completadas", value: completados, color: "text-emerald-600" },
                    { label: "Compensadas", value: compensados, color: "text-amber-600" },
                    { label: "Rechazadas / fallidas", value: conError, color: "text-red-600" },
                ].map((s) => (
                    <div key={s.label} className="bg-white border rounded-xl p-4">
                        <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                        <p className="text-xs text-gray-500">{s.label}</p>
                    </div>
                ))}
            </div>

            {/* Diagrama */}
            <div className="bg-white border rounded-xl p-5 space-y-3">
                <div>
                    <h3 className="text-sm font-semibold text-gray-800">Diagrama del proceso</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        {actual
                            ? `Instancia seleccionada: ${actual.correlationId ? actual.correlationId.slice(0, 8) : actual.id.slice(0, 8)} · ${actual.estado}`
                            : "Todavía no hay instancias. Haz una reserva para verla aquí."}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2 text-xs text-gray-600">
                        {LEYENDA.map((l) => (
                            <span key={l.texto} className="flex items-center gap-1.5">
                                <span className={`inline-block w-3 h-3 rounded-sm ${l.color}`} />
                                {l.texto}
                            </span>
                        ))}
                    </div>
                </div>
                {bpmnFalla
                    ? <Diagrama inst={actual} />
                    : <DiagramaBpmn inst={actual} onError={() => setBpmnFalla(true)} />}
            </div>

            {/* Detalle de pasos */}
            {actual && (
                <div className="bg-white border rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                        <h3 className="text-sm font-semibold text-gray-800">Pasos de la instancia</h3>
                        <Badge variant="outline" className={ESTADO_STYLES[actual.estado] ?? ""}>
                            {actual.estado}
                        </Badge>
                    </div>
                    {actual.mensaje && <p className="text-xs text-gray-500">{actual.mensaje}</p>}
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-gray-50">
                                <TableHead>#</TableHead>
                                <TableHead>Paso</TableHead>
                                <TableHead>Estado</TableHead>
                                <TableHead>Tiempo</TableHead>
                                <TableHead>Detalle</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {actual.pasos.map((p) => (
                                <TableRow key={p.orden}>
                                    <TableCell className="text-xs text-gray-500">{p.orden}</TableCell>
                                    <TableCell className="text-sm font-mono">{p.paso}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline" className={PASO_STYLES[p.estado] ?? ""}>
                                            {p.estado}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-xs text-gray-600">{p.duracionMs} ms</TableCell>
                                    <TableCell className="text-xs text-gray-500">{p.detalle ?? "—"}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}

            {/* Lista de instancias */}
            <div className="rounded-xl border bg-white overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-50">
                            <TableHead>Inicio</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead>Reserva</TableHead>
                            <TableHead>CorrelationId</TableHead>
                            <TableHead>Duración</TableHead>
                            <TableHead>Resultado</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {cargando ? (
                            <TableRow><TableCell colSpan={6} className="text-center py-12">
                                <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#d4663a]" />
                            </TableCell></TableRow>
                        ) : instancias.length === 0 ? (
                            <TableRow><TableCell colSpan={6} className="text-center py-12 text-gray-400">
                                No hay instancias registradas
                            </TableCell></TableRow>
                        ) : instancias.map((i) => (
                            <TableRow key={i.id}
                                onClick={() => setSeleccion(i.id)}
                                className={`cursor-pointer hover:bg-gray-50/50 ${actual?.id === i.id ? "bg-orange-50/60" : ""}`}>
                                <TableCell className="text-xs text-gray-500 whitespace-nowrap">
                                    {formatearFecha(i.inicio)}
                                </TableCell>
                                <TableCell>
                                    <Badge variant="outline" className={ESTADO_STYLES[i.estado] ?? ""}>
                                        {i.estado}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-xs text-gray-500 font-mono">
                                    {i.reservaId ? `#${i.reservaId.slice(0, 8)}` : "—"}
                                </TableCell>
                                <TableCell className="text-xs text-gray-500 font-mono" title={i.correlationId ?? ""}>
                                    {i.correlationId ? `${i.correlationId.slice(0, 8)}…` : "—"}
                                </TableCell>
                                <TableCell className="text-xs text-gray-600">{i.duracionMs} ms</TableCell>
                                <TableCell className="text-xs text-gray-500 max-w-[320px] truncate" title={i.mensaje ?? ""}>
                                    {i.mensaje ?? "—"}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}