interface AvisoPreciosPuertaProps {
    faltantes: readonly string[]
}

// Un total con piezas a $0 se ve igual que uno completo: se dice antes de descargar el PDF.
export function AvisoPreciosPuerta({ faltantes }: AvisoPreciosPuertaProps) {
    if (faltantes.length === 0) return null
    return (
        <div role="alert" className="rounded-lg border border-destructive bg-destructive/10 p-4 text-sm text-destructive">
            <p className="font-medium">El total está incompleto: hay materiales de puerta sin precio y se están cobrando a $0.</p>
            <p>Falta el precio de: {faltantes.join(", ")}. Cárgalos en la pestaña Precios o en Admin → Precios.</p>
        </div>
    )
}
