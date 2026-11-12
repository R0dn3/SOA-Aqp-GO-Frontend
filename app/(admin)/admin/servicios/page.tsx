// app/(admin)/admin/servicios/page.tsx
"use client";
export const dynamic = "force-dynamic";
import { useCallback, useEffect, useState } from "react";
import {
    Table, TableBody, TableCell, TableHead,
    TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw, Loader2, AlertCircle, FileCode2 } from "lucide-react";
import api from "@/lib/axios";
import { getCatalogo, CatalogoDto, ServicioDto } from "@/lib/admin";

const TIPO_STYLES: Record<string, string> = {
    PROCESO: "bg-purple-50 text-purple-700 border-purple-200",
    ENTIDAD: "bg-blue-50 text-blue-700 border-blue-200",
    TAREA: "bg-amber-50 text-amber-700 border-amber-200",
    UTILIDAD: "bg-gray-100 text-gray-600 border-gray-200",
};

const SLA_STYLES: Record<string, string> = {
    CUMPLE: "bg-emerald-100 text-emerald-700 border-emerald-200",
    NO_CUMPLE: "bg-red-100 text-red-600 border-red-200",
    SIN_DATOS: "bg-gray-100 text-gray-500 border-gray-200",
};

const SLA_LABELS: Record<string, string> = {
    CUMPLE: "Cumple",
    NO_CUMPLE: "No cumple",
    SIN_DATOS: "Sin datos",
};

const FILTROS = ["todos", "REST", "SOAP"];

export default function ServiciosAdminPage() {
    const [catalogo, setCatalogo] = useState<CatalogoDto | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [filtro, setFiltro] = useState("todos");

    const cargar = useCallback(async () => {
        try {
            setCatalogo(await getCatalogo());
            setError("");
        } catch {
            setError("Error al cargar el catálogo de servicios");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargar();
        const t = setInterval(cargar, 15000);
        return () => clearInterval(t);
    }, [cargar]);

    if (cargando) return (
        <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-[#d4663a]" />
        </div>
    );

    const servicios: ServicioDto[] = catalogo?.servicios ?? [];
    const visibles = servicios.filter((s) => filtro === "todos" || s.protocolo === filtro);
    const base = api.defaults.baseURL ?? "";

    const resumen = [
        { label: "Servicios registrados", value: servicios.length, color: "text-gray-800" },
        { label: "REST", value: servicios.filter((s) => s.protocolo === "REST").length, color: "text-gray-800" },
        { label: "SOAP", value: servicios.filter((s) => s.protocolo === "SOAP").length, color: "text-gray-800" },
        { label: "Cumplen su SLA", value: servicios.filter((s) => s.cumplimientoSla === "CUMPLE").length, color: "text-emerald-600" },
        { label: "No cumplen", value: servicios.filter((s) => s.cumplimientoSla === "NO_CUMPLE").length, color: "text-red-600" },
    ];

    return (
        <div className="space-y-6">

            {/* Encabezado */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">Catálogo de servicios</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        Registro de servicios del bus (tipo UDDI) con gobierno SOA: tipo, capa, versión, dueño, acceso y SLA frente a la latencia real.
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

            {/* Resumen */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {resumen.map((s) => (
                    <div key={s.label} className="bg-white border rounded-xl p-4">
                        <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                        <p className="text-xs text-gray-500">{s.label}</p>
                    </div>
                ))}
            </div>

            {/* Contratos */}
            <div className="bg-white border rounded-xl p-5 space-y-3">
                <div>
                    <h3 className="text-sm font-semibold text-gray-800">Contratos publicados (WSDL)</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        El contrato es lo que un consumidor necesita para descubrir y usar el servicio SOAP.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {(catalogo?.contratos ?? []).map((c) => (
                        <a key={c.nombre} href={`${base}${c.wsdl}`} target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg border bg-gray-50 hover:bg-orange-50 text-gray-700">
                            <FileCode2 className="h-3.5 w-3.5" /> {c.wsdl}
                        </a>
                    ))}
                    {(catalogo?.contratos.length ?? 0) === 0 && (
                        <p className="text-sm text-gray-400">No hay contratos publicados.</p>
                    )}
                </div>
            </div>

            {/* Filtros */}
            <div className="flex gap-2 flex-wrap">
                {FILTROS.map((f) => (
                    <Button key={f} size="sm"
                        variant={filtro === f ? "default" : "outline"}
                        className={filtro === f ? "bg-[#d4663a] hover:bg-[#b8532e]" : ""}
                        onClick={() => setFiltro(f)}>
                        {f === "todos" ? "Todos" : f}
                    </Button>
                ))}
            </div>

            {/* Tabla */}
            <div className="rounded-xl border bg-white overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-50">
                            <TableHead>Servicio</TableHead>
                            <TableHead>Tipo</TableHead>
                            <TableHead>Capa</TableHead>
                            <TableHead>Protocolo</TableHead>
                            <TableHead>Versión</TableHead>
                            <TableHead>Acceso</TableHead>
                            <TableHead>SLA</TableHead>
                            <TableHead>Real (prom.)</TableHead>
                            <TableHead>Cumplimiento</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {visibles.length === 0 ? (
                            <TableRow><TableCell colSpan={9} className="text-center py-12 text-gray-400">
                                No hay servicios para mostrar
                            </TableCell></TableRow>
                        ) : visibles.map((s) => (
                            <TableRow key={`${s.protocolo}-${s.id}`} className="hover:bg-gray-50/50 align-top">
                                <TableCell>
                                    <p className="text-sm font-semibold text-gray-800">{s.nombre}</p>
                                    <p className="text-xs text-gray-500">{s.descripcion}</p>
                                    <p className="text-[11px] text-gray-400 mt-0.5">
                                        Dueño: {s.propietario} · {s.estado}
                                    </p>
                                    <details className="mt-1">
                                        <summary className="text-[11px] text-[#d4663a] cursor-pointer">
                                            {s.endpoints.length} operación(es)
                                        </summary>
                                        <ul className="mt-1 space-y-0.5">
                                            {s.endpoints.map((e) => (
                                                <li key={e} className="text-[11px] font-mono text-gray-500">{e}</li>
                                            ))}
                                        </ul>
                                    </details>
                                </TableCell>
                                <TableCell>
                                    <Badge variant="outline" className={TIPO_STYLES[s.tipo] ?? ""}>{s.tipo}</Badge>
                                </TableCell>
                                <TableCell className="text-xs text-gray-600">{s.capa}</TableCell>
                                <TableCell className="text-xs font-mono text-gray-600">{s.protocolo}</TableCell>
                                <TableCell className="text-xs text-gray-600 whitespace-nowrap">{s.version}</TableCell>
                                <TableCell className="text-xs text-gray-600">{s.acceso}</TableCell>
                                <TableCell className="text-xs text-gray-600 whitespace-nowrap">{s.slaMs} ms</TableCell>
                                <TableCell className="text-xs text-gray-600 whitespace-nowrap">
                                    {s.llamadas === 0 ? "—" : (
                                        <>
                                            {s.promedioMs} ms
                                            <p className="text-[11px] text-gray-400">
                                                {s.llamadas} llamada(s)
                                                {s.errores > 0 && <span className="text-red-600"> · {s.errores} error(es)</span>}
                                            </p>
                                        </>
                                    )}
                                </TableCell>
                                <TableCell>
                                    <Badge variant="outline" className={SLA_STYLES[s.cumplimientoSla] ?? ""}>
                                        {SLA_LABELS[s.cumplimientoSla]}
                                    </Badge>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            <p className="text-[11px] text-gray-400">
                La latencia se mide con Micrometer desde el último arranque del backend. Tipo, capa y SLA son metadatos de gobierno definidos por el equipo.
            </p>
        </div>
    );
}