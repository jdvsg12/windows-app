// Shared number/date formatting so cotizador, calculadora and the PDF read the same way.

const formatNumber = (value: number | undefined, decimals: number): string =>
    (value ?? 0).toLocaleString("es-CO", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

export const formatCurrency = (value: number | undefined): string =>
    `$${(value ?? 0).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`

export const formatArea = (value: number | undefined, decimals = 2): string => `${formatNumber(value, decimals)} m²`

export const formatMm = (value: number | undefined): string => `${formatNumber(value, 0)} mm`

// Largo de una pieza por cortar: con su medio milímetro si lo tiene ("595,5 mm"), nunca redondeado.
export const formatLargoMm = (value: number): string => `${value.toLocaleString("es-CO", { maximumFractionDigits: 2 })} mm`

// Medida de un vidrio en mm, sin separador de miles: conserva el medio milímetro ("405,5"), que se
// puede marcar con cinta, y redondea las demás fracciones (los tercios de una ventana de 3 hojas).
export const medidaVidrio = (mm: number): string =>
    (Number.isInteger(mm * 2) ? mm : Math.round(mm)).toLocaleString("es-CO", { useGrouping: false, maximumFractionDigits: 1 })

export const formatMeters = (value: number | undefined, decimals = 2): string => `${formatNumber(value, decimals)} m`

export const formatCount = (value: number | undefined, decimals = 1): string => formatNumber(value, decimals)

export const formatPercent = (value: number | undefined, decimals = 1): string => `${formatNumber(value, decimals)} %`

export const formatDate = (date: Date | string): string => new Date(date).toLocaleDateString("es-CO")
