// components/procesos/DiagramaBpmn.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import "bpmn-js/dist/assets/diagram-js.css";
import { getBpmnXml, InstanciaProcesoDto, PasoProcesoDto } from "@/lib/admin";

type Estado = "ok" | "error" | "comp" | "gris" | "vacio";

interface CanvasApi {
    addMarker(id: string, clase: string): void;
    removeMarker(id: string, clase: string): void;
    zoom(valor: string, centro?: string): void;
}
interface ViewerApi {
    importXML(xml: string): Promise<unknown>;
    get(nombre: "canvas"): CanvasApi;
    destroy(): void;
}

// Paso de la traza → elemento del BPMN
const PASO_A_ELEMENTO: Record<string, string> = {
    "ESB-VALIDATE": "T_Validate",
    "ESB-IDEMPOTENCIA": "T_Idempotencia",
    "ESB-SPLIT": "T_Split",
    "ESB-ENRICH": "T_Enrich",
    "ESB-OPERATE": "T_Operate",
    "ESB-ROUTE": "GW_Route",
    "ESB-PUBLISH": "T_Publish",
};

// Elementos del flujo B2B de una empresa (pool "Integración B2B", BPMN v3)
const B2B_ELEMENTOS = [
    "Start_B2B", "GW_Circuito", "T_Armar", "T_Llamar", "B_Timeout", "GW_Resp",
    "T_Exito", "End_B2B_OK", "T_Fallo", "T_FallaRapida", "GW_Reint",
    "T_Dead", "T_Aviso", "End_B2B_Pend",
];

function estadoPaso(p?: PasoProcesoDto): Estado {
    switch (p?.estado) {
        case "OK": return "ok";
        case "ERROR": return "error";
        case "COMPENSADO": return "comp";
        case "OMITIDO": return "gris";
        default: return "vacio";
    }
}

function estadoAsync(valor?: string): Estado {
    switch (valor) {
        case "REGISTRADA":
        case "ENTREGADA": return "ok";
        case "FALLIDA": return "error";
        case "EN_PROCESO": return "comp";
        case "SIN_REGISTRO":
        case "SIN_ORDENES":
        case "SIN_FALLOS": return "gris";
        default: return "vacio";
    }
}

export function marcasDe(inst: InstanciaProcesoDto | null): Array<[string, Estado]> {
    if (!inst) return [];
    const pasoDe = (clave: string) => {
        const lista = inst.pasos.filter((p) => p.paso === clave);
        return lista[lista.length - 1];
    };
    const m: Array<[string, Estado]> = [];

    // Orquestación
    m.push(["Start_Solicitud", "ok"]);
    for (const [clave, elemento] of Object.entries(PASO_A_ELEMENTO)) {
        m.push([elemento, estadoPaso(pasoDe(clave))]);
    }
    const validateError = pasoDe("ESB-VALIDATE")?.estado === "ERROR";
    m.push(["B_Validate", validateError ? "error" : "vacio"]);
    m.push(["End_Rechazo", validateError ? "error" : "vacio"]);

    const rama = pasoDe("ESB-ROUTE")?.detalle ?? "";
    m.push(["T_Confirmar", /CONFIRMAR/i.test(rama) ? "ok" : "vacio"]);
    m.push(["T_Compensar", /COMPENSAR/i.test(rama) ? "comp" : "vacio"]);

    const publicado = pasoDe("ESB-PUBLISH")?.estado === "OK";
    m.push(["End_Orquestacion", publicado ? "ok" : "vacio"]);

    // Coreografía
    const coreo = inst.coreografia;
    const evento: Estado = !publicado ? "vacio" : coreo?.brokerFallo ? "error" : "ok";
    m.push(["Start_Evento", evento]);
    m.push(["GW_Paralelo", evento]);

    const proveedores = (coreo as { proveedores?: string } | undefined)?.proveedores;
    const subs: Array<[string, string, string | undefined]> = [
        ["T_Notificaciones", "End_Notificaciones", coreo?.notificaciones],
        ["T_Auditoria", "End_Auditoria", coreo?.auditoria],
        ["T_Proveedores", "End_Proveedores", proveedores],
    ];
    for (const [tarea, fin, valor] of subs) {
        const e = publicado ? estadoAsync(valor) : "vacio";
        m.push([tarea, e]);
        m.push([fin, e]);
    }

    // Integración B2B (BPMN v3): camino de éxito o de falla según lo que pasó con las empresas
    const b2b = publicado ? proveedores : undefined;
    const fallaRapida = !!coreo?.proveedoresFallaRapida; // circuito abierto: no se llamó a la empresa
    const b2bEstados: Record<string, Estado> = {};
    const poner = (ids: string[], e: Estado) => ids.forEach((id) => { b2bEstados[id] = e; });
    switch (b2b) {
        case "ENTREGADA":
            poner(["Start_B2B", "GW_Circuito", "T_Armar", "T_Llamar", "GW_Resp", "T_Exito", "End_B2B_OK"], "ok");
            break;
        case "FALLIDA":
            if (fallaRapida) {
                // Circuito abierto: se corta antes de armar el documento y de llamar a la empresa
                poner(["Start_B2B"], "ok");
                poner(["GW_Circuito", "T_FallaRapida", "GW_Reint", "T_Dead"], "error");
            } else {
                poner(["Start_B2B", "GW_Circuito", "T_Armar"], "ok");
                poner(["T_Llamar", "T_Fallo", "GW_Reint", "T_Dead"], "error");
            }
            poner(["T_Aviso", "End_B2B_Pend"], "comp"); // el cliente recibió el aviso de pendientes
            break;
        case "EN_PROCESO":
            poner(["Start_B2B"], "ok");
            poner(["GW_Circuito", "T_Armar", "T_Llamar"], "comp");
            break;
        case "SIN_ORDENES":
            poner(B2B_ELEMENTOS, "gris");
            break;
        default:
            break; // NO_APLICA o sin datos: queda atenuado
    }
    for (const id of B2B_ELEMENTOS) {
        m.push([id, b2bEstados[id] ?? "vacio"]);
    }
    return m;
}

const ESTILOS = `
.bpmn-live .estado-ok .djs-visual > rect,
.bpmn-live .estado-ok .djs-visual > polygon,
.bpmn-live .estado-ok .djs-visual > circle { fill: #d1fae5 !important; stroke: #10b981 !important; }
.bpmn-live .estado-error .djs-visual > rect,
.bpmn-live .estado-error .djs-visual > polygon,
.bpmn-live .estado-error .djs-visual > circle { fill: #fee2e2 !important; stroke: #ef4444 !important; }
.bpmn-live .estado-comp .djs-visual > rect,
.bpmn-live .estado-comp .djs-visual > polygon,
.bpmn-live .estado-comp .djs-visual > circle { fill: #fef3c7 !important; stroke: #f59e0b !important; }
.bpmn-live .estado-gris .djs-visual > rect,
.bpmn-live .estado-gris .djs-visual > polygon,
.bpmn-live .estado-gris .djs-visual > circle { fill: #f3f4f6 !important; stroke: #9ca3af !important; }
.bpmn-live .estado-vacio .djs-visual { opacity: 0.4; }
.bpmn-live .djs-container svg { background: transparent; }
`;

export default function DiagramaBpmn({
    inst,
    onError,
}: {
    inst: InstanciaProcesoDto | null;
    onError?: () => void;
}) {
    const contenedor = useRef<HTMLDivElement>(null);
    const viewerRef = useRef<ViewerApi | null>(null);
    const aplicadas = useRef<Array<[string, Estado]>>([]);
    const [listo, setListo] = useState(false);

    // Carga el BPMN v3 desde el backend y lo dibuja una sola vez
    useEffect(() => {
        let cancelado = false;
        let viewer: ViewerApi | null = null;

        (async () => {
            try {
                const [modulo, xml] = await Promise.all([
                    import("bpmn-js/lib/Viewer"),
                    getBpmnXml(3),
                ]);
                if (cancelado || !contenedor.current) return;
                const Viewer = modulo.default as new (o: { container: HTMLElement }) => ViewerApi;
                viewer = new Viewer({ container: contenedor.current });
                await viewer.importXML(xml);
                viewer.get("canvas").zoom("fit-viewport", "auto");
                viewerRef.current = viewer;
                setListo(true);
            } catch {
                if (!cancelado) onError?.();
            }
        })();

        const ajustar = () => {
            try { viewerRef.current?.get("canvas").zoom("fit-viewport", "auto"); } catch { /* ignorar */ }
        };
        window.addEventListener("resize", ajustar);

        return () => {
            cancelado = true;
            window.removeEventListener("resize", ajustar);
            viewer?.destroy();
            viewerRef.current = null;
            aplicadas.current = [];
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Pinta los elementos según la instancia seleccionada
    useEffect(() => {
        const viewer = viewerRef.current;
        if (!listo || !viewer) return;
        const canvas = viewer.get("canvas");
        for (const [id, estado] of aplicadas.current) {
            try { canvas.removeMarker(id, `estado-${estado}`); } catch { /* ignorar */ }
        }
        aplicadas.current = [];
        for (const [id, estado] of marcasDe(inst)) {
            try {
                canvas.addMarker(id, `estado-${estado}`);
                aplicadas.current.push([id, estado]);
            } catch { /* elemento inexistente: se ignora */ }
        }
    }, [inst, listo]);

    return (
        <div>
            <style>{ESTILOS}</style>
            <div ref={contenedor} className="bpmn-live w-full h-[920px]" />
        </div>
    );
}