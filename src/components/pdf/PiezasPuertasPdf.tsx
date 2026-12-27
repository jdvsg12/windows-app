import { Text, View } from "@react-pdf/renderer"

import { formatLargoMm } from "@/lib/format"
import { estilosBase } from "@/lib/pdf/estilos"
import type { PiezaPuertaPlanCorte } from "@/lib/types"
import { TablaPdf, type ColumnaPdf } from "./TablaPdf"

const COLUMNAS: readonly ColumnaPdf[] = [
    { titulo: "Código", estilo: { width: "10%" } },
    { titulo: "Pieza", estilo: { flex: 1 } },
    { titulo: "Perfil", estilo: { width: "28%" } },
    { titulo: "Color", estilo: { width: "16%" } },
    { titulo: "Largo", estilo: { width: "12%", textAlign: "right" } },
    { titulo: "Cortes", estilo: { width: "12%" } },
]

interface PiezasPuertasPdfProps {
    piezas: readonly PiezaPuertaPlanCorte[]
}

export function PiezasPuertasPdf({ piezas }: PiezasPuertasPdfProps) {
    if (piezas.length === 0) return null
    const filas = piezas.map(({ codigo, pieza, perfil, color, longitud, cortes }) => [
        codigo,
        pieza,
        perfil,
        color,
        formatLargoMm(longitud),
        cortes.map((angulo) => `${angulo}°`).join(" / "),
    ])
    return (
        <View>
            <Text style={estilosBase.subtitulo}>Piezas de puertas (ingletes medidos por la punta larga)</Text>
            <TablaPdf columnas={COLUMNAS} filas={filas} />
        </View>
    )
}
