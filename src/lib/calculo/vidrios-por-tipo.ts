// Vidrios del proyecto por color y calibre: lo que se acomoda junto en las mismas láminas. Lo usan
// el plan de corte y el costeo, así las láminas que se cobran son las que se cortan. Puro.
import { asignarCodigos } from "./codigos"
import { agruparPorTipoVidrio, etiquetaTipoVidrio, etiquetarVidrios } from "./grupos"
import { calcularVidrios } from "./motor-8025"
import type { PlanPuertas } from "./plan-puertas"
import { claveVidrio, type ClaveVidrio, type DescuentosPorSistema, type Ventana, type VidrioCorte } from "@/lib/types"

export interface GrupoVidrios {
    clave: ClaveVidrio
    etiqueta: string
    vidrios: VidrioCorte[]
}

// Los vidrios de puertas van a las mismas láminas que los de ventanas del mismo color y calibre.
export function agruparVidrios(
    ventanas: readonly Ventana[],
    descuentos: DescuentosPorSistema,
    planPuertas: PlanPuertas,
): GrupoVidrios[] {
    const grupos = new Map<ClaveVidrio, GrupoVidrios>()
    for (const { clave, etiqueta, ventanas: grupo } of agruparPorTipoVidrio(ventanas)) {
        const vidrios = etiquetarVidrios(asignarCodigos(calcularVidrios(grupo, descuentos), ventanas), etiqueta)
        grupos.set(clave, { clave, etiqueta, vidrios })
    }
    const puertaPorId = new Map(planPuertas.puertas.map(({ puerta }) => [puerta.id, puerta]))
    for (const vidrio of planPuertas.vidrios) {
        const puerta = puertaPorId.get(vidrio.ventanaId ?? "")
        if (!puerta) continue
        const clave = claveVidrio(puerta.colorVidrio, puerta.calibreVidrio)
        const grupo = grupos.get(clave) ?? { clave, etiqueta: etiquetaTipoVidrio(puerta.colorVidrio, puerta.calibreVidrio), vidrios: [] }
        grupo.vidrios.push({ ...vidrio, grupo: grupo.etiqueta })
        grupos.set(clave, grupo)
    }
    return [...grupos.values()]
}
