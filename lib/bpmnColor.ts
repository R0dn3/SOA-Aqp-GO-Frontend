// lib/bpmnColor.ts
// Pinta el BPMN con el estado de una instancia (extensión bioc de bpmn.io)
import type { InstanciaProcesoDto } from "@/lib/admin";
import { marcasDe } from "@/components/procesos/DiagramaBpmn";

const NS_BPMN = "http://www.omg.org/spec/BPMN/20100524/MODEL";
const NS_DI = "http://www.omg.org/spec/BPMN/20100524/DI";
const NS_BIOC = "http://bpmn.io/schema/bpmn/biocolor/1.0";

// [relleno, borde]
const COLORES: Record<string, [string, string]> = {
    ok: ["#d1fae5", "#10b981"],
    error: ["#fee2e2", "#ef4444"],
    comp: ["#fef3c7", "#f59e0b"],
    gris: ["#f3f4f6", "#9ca3af"],
    vacio: ["#ffffff", "#d1d5db"],
};

export function colorearBpmn(xml: string, inst: InstanciaProcesoDto): string {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
        throw new Error("BPMN inválido");
    }

    // Colores por elemento
    const formas = Array.from(doc.getElementsByTagNameNS(NS_DI, "BPMNShape"));
    for (const [id, estado] of marcasDe(inst)) {
        const forma = formas.find((f) => f.getAttribute("bpmnElement") === id);
        if (!forma) continue;
        const [relleno, borde] = COLORES[estado];
        forma.setAttributeNS(NS_BIOC, "bioc:fill", relleno);
        forma.setAttributeNS(NS_BIOC, "bioc:stroke", borde);
    }

    // Nota de documentación con los datos de la instancia
    const proceso = doc.getElementsByTagNameNS(NS_BPMN, "process")[0];
    if (proceso) {
        const nota = doc.createElementNS(NS_BPMN, "bpmn:documentation");
        nota.textContent =
            `Instancia ${inst.correlationId ?? inst.id} · ${inst.estado}` +
            (inst.reservaId ? ` · reserva ${inst.reservaId}` : "") +
            (inst.mensaje ? ` · ${inst.mensaje}` : "");
        proceso.insertBefore(nota, proceso.firstChild);
    }

    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(doc);
}