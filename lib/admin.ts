// lib/admin.ts
import api from "@/lib/axios";

export interface StatsDto {
  totalPaquetes: number;
  totalReservas: number;
  totalUsuarios: number;
  totalProveedores: number;
  reservasHoy: number;
  reservasPendientesPago: number;
  ingresosTotales: number;
}

export interface ActividadRecienteDto {
  id: string;
  clienteNombre: string;
  clienteEmail: string;
  paqueteNombre: string;
  fechaSalida: string;
  numPersonas: number;
  precioTotal: number;
  estado: string;
  createdAt: string;
}

export interface PaqueteAdminDto {
  id: string;
  nombre: string;
  lugares: string[];
  precioBase: number;
  duracionDias: number;
  duracionNoches: number;
  totalReservas: number;
  ingresosTotales: number;
  fotoPrincipal?: string;
  activo: boolean;
  createdAt: string;
}

export interface PagoAdminDto {
  id: string;
  reservaId: string;
  clienteNombre: string;
  clienteEmail: string;
  paqueteNombre: string;
  monto: number;
  metodo: string;
  estado: string;
  referencia: string;
  fechaPago: string;
}

export interface PagoStatsDto {
  totalPagos: number;
  pagosVerificados: number;
  pagosPendientes: number;
  pagosRechazados: number;
  montoTotalVerificado: number;
}

// ── Mensajería (ESB) ─────────────────────────────────────────

export interface EntregaDto {
  id: string;
  estado: "ENTREGADA" | "FALLIDA" | "REPROCESADA";
  suscriptor: string;
  eventoTipo: string;
  reservaId: string;
  clienteNombre: string;
  detalle: string;
  correlationId: string;
  fecha: string;
  reprocesable: boolean;
}

export interface EntregaStatsDto {
  entregadas: number;
  fallidas: number;
  reprocesadas: number;
}

export interface ResultadoSuscriptorDto {
  suscriptor: string;
  estado: string;
}

export interface AuditoriaDto {
  id: string;
  tipoEvento: string;
  reservaId: string;
  clienteNombre: string;
  clienteEmail: string;
  paqueteNombre: string;
  monto: string;
  metodo: string;
  estadoPago: string;
  correlationId: string;
  fecha: string;
  resultados: ResultadoSuscriptorDto[];
}

export interface ConfigMensajeriaDto {
  simularFalloNotificaciones: boolean;
}

export interface ResultadoReprocesoDto {
  ok: boolean;
  mensaje: string;
}

export interface ResumenReprocesoDto {
  intentados: number;
  exitosos: number;
  fallidos: number;
}

export interface MetodoPagoConfigDto {
  metodo: "TARJETA" | "YAPE" | "PLIN" | "TRANSFERENCIA" | "EFECTIVO";
  activo: boolean;
}

export async function getStats(): Promise<StatsDto> {
  const res = await api.get<StatsDto>("/api/admin/stats");
  return res.data;
}

export async function getActividadReciente(): Promise<ActividadRecienteDto[]> {
  const res = await api.get<ActividadRecienteDto[]>("/api/admin/actividad-reciente");
  return res.data;
}

export async function getPaquetesAdmin(): Promise<PaqueteAdminDto[]> {
  const res = await api.get<PaqueteAdminDto[]>("/api/admin/paquetes");
  return res.data;
}

export async function getPagosAdmin(): Promise<PagoAdminDto[]> {
  const res = await api.get<PagoAdminDto[]>("/api/admin/pagos");
  return res.data;
}

export async function getPagoStats(): Promise<PagoStatsDto> {
  const res = await api.get<PagoStatsDto>("/api/admin/pagos/stats");
  return res.data;
}

export async function cambiarEstadoReserva(
  id: string,
  estado: string
): Promise<void> {
  await api.patch(`/api/reservas/${id}/estado`, { estado });
}

export async function getMetodosPago(): Promise<MetodoPagoConfigDto[]> {
  const res = await api.get<MetodoPagoConfigDto[]>("/api/admin/metodos-pago");
  return res.data;
}

export async function actualizarMetodoPago(metodo: string, activo: boolean): Promise<MetodoPagoConfigDto> {
  const res = await api.patch<MetodoPagoConfigDto>(`/api/admin/metodos-pago/${metodo}`, { activo });
  return res.data;
}

export async function getEntregas(): Promise<EntregaDto[]> {
  const res = await api.get<EntregaDto[]>("/api/admin/esb/entregas");
  return res.data;
}

export async function getEntregaStats(): Promise<EntregaStatsDto> {
  const res = await api.get<EntregaStatsDto>("/api/admin/esb/entregas/stats");
  return res.data;
}

export async function getAuditoria(): Promise<AuditoriaDto[]> {
  const res = await api.get<AuditoriaDto[]>("/api/admin/esb/auditoria");
  return res.data;
}

export async function getConfigMensajeria(): Promise<ConfigMensajeriaDto> {
  const res = await api.get<ConfigMensajeriaDto>("/api/admin/esb/config");
  return res.data;
}

export async function actualizarConfigMensajeria(
  simularFalloNotificaciones: boolean
): Promise<ConfigMensajeriaDto> {
  const res = await api.patch<ConfigMensajeriaDto>("/api/admin/esb/config", {
    simularFalloNotificaciones,
  });
  return res.data;
}

export async function reprocesarEntrega(id: string): Promise<ResultadoReprocesoDto> {
  const res = await api.post<ResultadoReprocesoDto>(`/api/admin/esb/entregas/${id}/reprocesar`);
  return res.data;
}

export async function reprocesarTodas(): Promise<ResumenReprocesoDto> {
  const res = await api.post<ResumenReprocesoDto>("/api/admin/esb/entregas/reprocesar-todos");
  return res.data;
}

// ── Procesos (BPM) ───────────────────────────────────────────

export interface PasoProcesoDto {
  orden: number;
  paso: string;
  estado: string;
  duracionMs: number;
  detalle: string | null;
}

export interface CoreografiaDto {
  auditoria: string;
  notificaciones: string;
  proveedores: string;
  brokerFallo: boolean;
  proveedoresFallaRapida?: boolean; // true: circuito abierto, no se llamó a la empresa
}

export interface InstanciaProcesoDto {
  id: string;
  proceso: string;
  estado: string;
  reservaId: string | null;
  correlationId: string | null;
  usuarioId: string | null;
  inicio: string;
  duracionMs: number;
  mensaje: string | null;
  pasos: PasoProcesoDto[];
  coreografia: CoreografiaDto;
}

export async function getProcesos(): Promise<InstanciaProcesoDto[]> {
  const res = await api.get<InstanciaProcesoDto[]>("/api/admin/procesos");
  return res.data;
}

export async function descargarBpmn(): Promise<void> {
  const res = await api.get("/api/admin/procesos/definicion/bpmn", { responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "reservar_y_pagar.v3.bpmn";
  a.click();
  URL.revokeObjectURL(url);
}

// ── BAM ──────────────────────────────────────────────────────

export interface PasoStatDto {
  paso: string;
  veces: number;
  promedioMs: number;
  maxMs: number;
  errores: number;
  porcentajeTiempo: number;
}

export interface PuntoBamDto {
  inicio: string;
  duracionMs: number;
  estado: string;
}

export interface AlarmaBamDto {
  nivel: "CRITICA" | "ADVERTENCIA" | "INFO";
  codigo: string;
  mensaje: string;
}

export interface BamDto {
  total: number;
  completados: number;
  compensados: number;
  rechazados: number;
  fallidos: number;
  repetidos: number;
  tasaExito: number;
  tasaCompensacion: number;
  tasaRechazo: number;
  duracionPromedioMs: number;
  duracionP95Ms: number;
  ultimaHora: number;
  deadLetterPendientes: number;
  cuelloBotella: string | null;
  umbralDuracionMs: number;
  pasos: PasoStatDto[];
  serie: PuntoBamDto[];
  alarmas: AlarmaBamDto[];
}

export async function getBam(): Promise<BamDto> {
  const res = await api.get<BamDto>("/api/admin/bam/kpis");
  return res.data;
}

// ── Catálogo de servicios (gobierno SOA) ─────────────────────

export interface ServicioDto {
  id: string;
  nombre: string;
  tipo: string;
  capa: string;
  protocolo: "REST" | "SOAP";
  version: string;
  propietario: string;
  estado: string;
  acceso: string;
  descripcion: string;
  slaMs: number;
  endpoints: string[];
  llamadas: number;
  promedioMs: number;
  maxMs: number;
  errores: number;
  cumplimientoSla: "CUMPLE" | "NO_CUMPLE" | "SIN_DATOS";
}

export interface ContratoDto {
  nombre: string;
  wsdl: string;
}

export interface CatalogoDto {
  servicios: ServicioDto[];
  contratos: ContratoDto[];
}

export async function getCatalogo(): Promise<CatalogoDto> {
  const res = await api.get<CatalogoDto>("/api/admin/esb/catalogo");
  return res.data;
}

// ── B2B Proveedores ──────────────────────────────────────────

export interface OrdenProveedorDto {
  id: string;
  reservaId: string;
  proveedorId: string;
  proveedorNombre: string;
  tipoProveedor: string;
  rol: string;
  estado: "PENDIENTE" | "ACEPTADA" | "RECHAZADA" | "ANULADA";
  motivo: string | null;
  detalle: string | null;
  correlationId: string | null;
  creadaEn: string;
  actualizadaEn: string;
}

export async function getOrdenesB2b(): Promise<OrdenProveedorDto[]> {
  const res = await api.get<OrdenProveedorDto[]>("/api/admin/b2b/ordenes");
  return res.data;
}

// ── B2B: modos de falla e interruptor de circuito por proveedor ──

export type ModoProveedor = "NORMAL" | "CAIDO" | "LENTO" | "INTERMITENTE";
export type EstadoCircuito = "CERRADO" | "ABIERTO" | "SEMIABIERTO";

export interface EstadoProveedorDto {
  proveedorId: string;
  modo: ModoProveedor;
  circuito: EstadoCircuito;
  fallasSeguidas: number;
  reabreEnSeg: number;
}

export interface EstadosB2bDto {
  umbral: number;
  abiertoSeg: number;
  timeoutMs: number;
  proveedores: EstadoProveedorDto[];
}

export async function getEstadosProveedores(): Promise<EstadosB2bDto> {
  const res = await api.get<EstadosB2bDto>("/api/admin/b2b/proveedores-estado");
  return res.data;
}

export async function setModoProveedor(id: string, modo: ModoProveedor): Promise<EstadosB2bDto> {
  const res = await api.patch<EstadosB2bDto>(`/api/admin/b2b/proveedores/${id}/modo`, { modo });
  return res.data;
}

export async function setModoTodos(modo: ModoProveedor): Promise<EstadosB2bDto> {
  const res = await api.patch<EstadosB2bDto>("/api/admin/b2b/proveedores/modo", { modo });
  return res.data;
}

export async function restablecerCircuito(id: string): Promise<EstadosB2bDto> {
  const res = await api.post<EstadosB2bDto>(`/api/admin/b2b/proveedores/${id}/circuito/restablecer`);
  return res.data;
}

// ── BPMN como texto (para dibujarlo en pantalla) ─────────────
export async function getBpmnXml(version = 3): Promise<string> {
  const res = await api.get<string>("/api/admin/procesos/definicion/bpmn", {
    params: { version },
    responseType: "text",
    transformResponse: (d) => d,
  });
  return res.data;
}