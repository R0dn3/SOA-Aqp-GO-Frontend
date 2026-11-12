// app/(admin)/admin/b2b/page.tsx
"use client";
export const dynamic = "force-dynamic";
import { useCallback, useEffect, useState } from "react";
import {
    Table, TableBody, TableCell, TableHead,
    TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    RefreshCw, Loader2, AlertCircle, CheckCircle2, XCircle,
} from "lucide-react";
import {
    getOrdenesB2b, getConfigB2b, actualizarConfigB2b, OrdenProveedorDto,
} from "@/lib/admin";

const ESTADO_STYLES: Record<string, string> = {
    ACEPTADA: "bg-emerald-100 text-emerald-700 border-emerald-200",
    RECHAZADA: "bg-red-100 text-red-600 border-red-200",
    ANULADA: "bg-gray-100 text-gray-600 border-gray-200",
};

const EJEMPLO = `POST /api/b2b/proveedores/ordenes
X-B2B-Token: <aqpgo.b2b.token>
Content-Type: application/json

{
  "tipoDocumento": "ORDERS",
  "idDocumento": "<reservaId>:<proveedorId>",
  "reservaId": "...", "proveedorId": "...", "proveedorNombre": "...",
  "tipoProveedor": "HOTEL", "rol": "HOTEL",
  "paquete": "...", "cliente": "...", "fechaSalida": "2026-12-01",
  "personas": 2, "correlationId": "..."
}

Respuesta 200:  { "tipoDocumento": "ORDRSP", "estado": "ACEPTADA | RECHAZADA", "motivo": "..." }
Respuesta 401:  token inválido o ausente
Respuesta 409:  documento duplicado (idempotencia: no se crea otra orden)
Respuesta 422:  documento inválido (faltan campos)
Respuesta 503:  proveedor no disponible (se reintenta y, si agota, va a dead letter)

POST /api/b2b/proveedores/cambios   (ORDCHG: anula la orden de una reserva cancelada)`;

function formatearFecha(f: string) {
    return f ? new Date(f).toLocaleString("es-PE") : "—";
}

export default function B2bAdminPage() {
    const [ordenes, setOrdenes] = useState<OrdenProveedorDto[]>([]);
    const [disponible, setDisponible] = useState(true);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [cambiando, setCambiando] = useState(false);

    const cargar = useCallback(async () => {
        try {
            const [o, c] = await Promise.all([getOrdenesB2b(), getConfigB2b()]);
            setOrdenes(o);
            setDisponible(c.proveedoresDisponibles);
            setError("");
        } catch {
            setError("Error al cargar las órdenes B2B");
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargar();
        const t = setInterval(cargar, 10000);
        return () => clearInterval(t);
    }, [cargar]);

    async function toggleDisponibilidad() {
        setCambiando(true);
        try {
            const c = await actualizarConfigB2b(!disponible);
            setDisponible(c.proveedoresDisponibles);
        } catch {
            setError("No se pudo cambiar la disponibilidad de los proveedores");
        } finally {
            setCambiando(false);
        }
    }

    const aceptadas = ordenes.filter((o) => o.estado === "ACEPTADA").length;
    const rechazadas = ordenes.filter((o) => o.estado === "RECHAZADA").length;
    const anuladas = ordenes.filter((o) => o.estado === "ANULADA").length;

    return (
        <div className="space-y-6">

            {/* Encabezado */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">B2B · Proveedores</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        Cuando una reserva se confirma, AQP Go envía una orden de servicio a cada proveedor del paquete (hotel, transporte, restaurante).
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

            {/* Simulación */}
            <div className="bg-white border rounded-xl p-5 space-y-3">
                <div>
                    <h3 className="text-sm font-semibold text-gray-800">Simular proveedores no disponibles</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Solo para demostración. Con los proveedores caídos, la orden falla (HTTP 503), el suscriptor reintenta 3 veces y el mensaje queda en dead letter. Al reactivarlos, puedes reprocesar desde Mensajería.
                    </p>
                </div>
                <button
                    disabled={cambiando}
                    onClick={toggleDisponibilidad}
                    className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all flex items-center gap-2 disabled:opacity-50 ${disponible
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                        }`}>
                    {cambiando
                        ? <Loader2 className="h-3 w-3 animate-spin" />
                        : disponible ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {disponible ? "Proveedores disponibles — clic para simular caída" : "Proveedores CAÍDOS — clic para restablecer"}
                </button>
            </div>

            {/* Resumen */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: "Órdenes recibidas", value: ordenes.length, color: "text-gray-800" },
                    { label: "Aceptadas", value: aceptadas, color: "text-emerald-600" },
                    { label: "Rechazadas", value: rechazadas, color: "text-red-600" },
                    { label: "Anuladas", value: anuladas, color: "text-gray-600" },
                ].map((s) => (
                    <div key={s.label} className="bg-white border rounded-xl p-4">
                        <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                        <p className="text-xs text-gray-500">{s.label}</p>
                    </div>
                ))}
            </div>

            {/* Tabla */}
            <div className="rounded-xl border bg-white overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-50">
                            <TableHead>Fecha</TableHead>
                            <TableHead>Reserva</TableHead>
                            <TableHead>Proveedor</TableHead>
                            <TableHead>Detalle de la orden</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead>Respuesta</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {cargando ? (
                            <TableRow><TableCell colSpan={6} className="text-center py-12">
                                <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#d4663a]" />
                            </TableCell></TableRow>
                        ) : ordenes.length === 0 ? (
                            <TableRow><TableCell colSpan={6} className="text-center py-12 text-gray-400">
                                Todavía no hay órdenes. Confirma una reserva de un paquete con proveedores asignados.
                            </TableCell></TableRow>
                        ) : ordenes.map((o) => (
                            <TableRow key={o.id} className="hover:bg-gray-50/50">
                                <TableCell className="text-xs text-gray-500 whitespace-nowrap">
                                    {formatearFecha(o.creadaEn)}
                                </TableCell>
                                <TableCell className="text-xs text-gray-500 font-mono">
                                    #{o.reservaId?.slice(0, 8)}
                                </TableCell>
                                <TableCell>
                                    <p className="text-sm font-medium text-gray-800">{o.proveedorNombre}</p>
                                    <p className="text-xs text-gray-400">{o.tipoProveedor} · {o.rol}</p>
                                </TableCell>
                                <TableCell className="text-xs text-gray-500 max-w-[280px]">{o.detalle ?? "—"}</TableCell>
                                <TableCell>
                                    <Badge variant="outline" className={ESTADO_STYLES[o.estado] ?? ""}>{o.estado}</Badge>
                                </TableCell>
                                <TableCell className="text-xs text-gray-500">{o.motivo ?? "—"}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            {/* Contrato */}
            <div className="bg-white border rounded-xl p-5 space-y-3">
                <div>
                    <h3 className="text-sm font-semibold text-gray-800">Contrato de integración B2B</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Documentos tipo EDI (ORDERS, ORDRSP, ORDCHG) sobre REST, con token por socio e idempotencia.
                    </p>
                </div>
                <pre className="text-[11px] leading-relaxed bg-gray-50 border rounded-lg p-4 overflow-x-auto text-gray-700">{EJEMPLO}</pre>
            </div>
        </div>
    );
}