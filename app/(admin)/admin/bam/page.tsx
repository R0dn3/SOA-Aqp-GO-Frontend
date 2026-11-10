// app/(admin)/admin/bam/page.tsx
"use client";
export const dynamic = "force-dynamic";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
    RefreshCw, Loader2, AlertCircle, AlertTriangle, Info, CheckCircle2, XOctagon,
} from "lucide-react";
import { getBam, BamDto } from "@/lib/admin";

const NIVEL_STYLES: Record<string, string> = {
    CRITICA: "bg-red-50 text-red-700 border-red-200",
    ADVERTENCIA: "bg-amber-50 text-amber-700 border-amber-200",
    INFO: "bg-sky-50 text-sky-700 border-sky-200",
};

const ESTADO_COLOR: Record<string, string> = {
    COMPLETADO: "#10b981",
    COMPENSADO: "#f59e0b",
    RECHAZADO: "#ef4444",
    FALLIDO: "#ef4444",
    REPETIDO: "#0ea5e9",
};

function IconoNivel({ nivel }: { nivel: string }) {
    if (nivel === "CRITICA") return <XOctagon className="h-4 w-4 flex-shrink-0" />;
    if (nivel === "ADVERTENCIA") return <AlertTriangle className="h-4 w-4 flex-shrink-0" />;
    return <Info className="h-4 w-4 flex-shrink-0" />;
}

export default function BamAdminPage() {
    const [bam, setBam] = useState<BamDto | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");

    const cargar = useCallback(async () => {
        try {
            setBam(await getBam());
            setError("");
        } catch {
            setError("Error al cargar los indicadores");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargar();
        const t = setInterval(cargar, 10000);
        return () => clearInterval(t);
    }, [cargar]);

    if (cargando) return (
        <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-[#d4663a]" />
        </div>
    );

    const maxPaso = Math.max(1, ...(bam?.pasos.map((p) => p.promedioMs) ?? [1]));
    const maxSerie = Math.max(1, ...(bam?.serie.map((p) => p.duracionMs) ?? [1]));

    const tarjetas = bam ? [
        { label: "Procesos analizados", value: bam.total, color: "text-gray-800" },
        { label: "Tasa de éxito", value: `${bam.tasaExito}%`, color: "text-emerald-600" },
        { label: "Tasa de compensación", value: `${bam.tasaCompensacion}%`, color: "text-amber-600" },
        { label: "Rechazos / fallos", value: `${bam.tasaRechazo}%`, color: "text-red-600" },
        { label: "Duración promedio", value: `${bam.duracionPromedioMs} ms`, color: "text-gray-800" },
        { label: "Duración p95", value: `${bam.duracionP95Ms} ms`, color: "text-gray-800" },
        { label: "Última hora", value: bam.ultimaHora, color: "text-gray-800" },
        { label: "Dead letter pendientes", value: bam.deadLetterPendientes, color: bam.deadLetterPendientes > 0 ? "text-red-600" : "text-gray-800" },
    ] : [];

    return (
        <div className="space-y-6">

            {/* Encabezado */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">BAM · Monitoreo del negocio</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        Indicadores en tiempo real del proceso reservarYPagar (últimos 200 procesos). Se actualiza cada 10 s.
                    </p>
                </div>
                <Button size="sm" variant="outline" onClick={cargar}>
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Actualizar
                </Button>
            </div>

            {error && (
                <div className="flex items-center gap-2 text-red-600 text-sm p-3 bg-red-50 rounded-xl border border-red-200">
                    <AlertCircle className="h-4 w-4" /> {error}
                </div>
            )}

            {bam && (
                <>
                    {/* Alarmas */}
                    <div className="bg-white border rounded-xl p-5 space-y-3">
                        <h3 className="text-sm font-semibold text-gray-800">Alarmas</h3>
                        {bam.alarmas.length === 0 ? (
                            <div className="flex items-center gap-2 text-emerald-700 text-sm p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                                <CheckCircle2 className="h-4 w-4" /> Sin alarmas: todo opera con normalidad
                            </div>
                        ) : bam.alarmas.map((a) => (
                            <div key={a.codigo}
                                className={`flex items-start gap-2 text-sm p-3 rounded-xl border ${NIVEL_STYLES[a.nivel] ?? ""}`}>
                                <IconoNivel nivel={a.nivel} />
                                <div>
                                    <p className="font-semibold text-xs">{a.nivel} · {a.codigo}</p>
                                    <p>{a.mensaje}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Indicadores */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {tarjetas.map((s) => (
                            <div key={s.label} className="bg-white border rounded-xl p-4">
                                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                                <p className="text-xs text-gray-500">{s.label}</p>
                            </div>
                        ))}
                    </div>

                    {/* Tiempo por paso */}
                    <div className="bg-white border rounded-xl p-5 space-y-4">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-800">Tiempo promedio por paso</h3>
                            <p className="text-xs text-gray-500 mt-0.5">
                                El paso más largo es el cuello de botella: donde conviene optimizar primero.
                            </p>
                        </div>
                        {bam.pasos.length === 0 ? (
                            <p className="text-sm text-gray-400">Todavía no hay datos.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {bam.pasos.map((p) => {
                                    const esCuello = p.paso === bam.cuelloBotella;
                                    return (
                                        <div key={p.paso} className="flex items-center gap-3">
                                            <span className="w-36 text-xs font-mono text-gray-600 flex-shrink-0">{p.paso}</span>
                                            <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                                                <div className="h-5 rounded-full"
                                                    style={{
                                                        width: `${Math.max(2, (p.promedioMs / maxPaso) * 100)}%`,
                                                        background: esCuello ? "#f59e0b" : "#10b981",
                                                    }} />
                                            </div>
                                            <span className="w-52 text-xs text-gray-600 flex-shrink-0">
                                                {p.promedioMs} ms · máx {p.maxMs} ms · {p.porcentajeTiempo}%
                                                {p.errores > 0 && <span className="text-red-600"> · {p.errores} error(es)</span>}
                                                {esCuello && <span className="text-amber-600 font-semibold"> · cuello</span>}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Tendencia */}
                    <div className="bg-white border rounded-xl p-5 space-y-3">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-800">Tendencia: duración de los últimos procesos</h3>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Cada barra es un proceso (el más reciente a la derecha). Verde = completado, ámbar = compensado, rojo = rechazado o fallido.
                            </p>
                        </div>
                        {bam.serie.length === 0 ? (
                            <p className="text-sm text-gray-400">Todavía no hay datos.</p>
                        ) : (
                            <div className="flex items-end gap-1.5 h-32">
                                {bam.serie.map((p, i) => (
                                    <div key={i} className="flex-1 rounded-t"
                                        title={`${new Date(p.inicio).toLocaleTimeString("es-PE")} · ${p.estado} · ${p.duracionMs} ms`}
                                        style={{
                                            height: `${Math.max(4, (p.duracionMs / maxSerie) * 100)}%`,
                                            background: ESTADO_COLOR[p.estado] ?? "#9ca3af",
                                        }} />
                                ))}
                            </div>
                        )}
                        <p className="text-[11px] text-gray-400">
                            Umbral de lentitud configurado: {bam.umbralDuracionMs} ms.
                        </p>
                    </div>
                </>
            )}
        </div>
    );
}