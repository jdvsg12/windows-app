import { describe, expect, it } from "vitest"

import { formatArea, formatCount, formatCurrency, formatDate, formatLargoMm, formatMeters, formatMm, formatPercent, formatProductos, medidaVidrio } from "@/lib/format"

describe("lib/format", () => {
    it("formatCurrency: sin decimales, con separador de miles es-CO", () => {
        expect(formatCurrency(1026768)).toBe("$1.026.768")
        expect(formatCurrency(0)).toBe("$0")
        expect(formatCurrency(undefined)).toBe("$0")
    })

    it("formatArea: 2 decimales por defecto, con m²", () => {
        expect(formatArea(10.6)).toBe("10,60 m²")
        expect(formatArea(4.2, 3)).toBe("4,200 m²")
        expect(formatArea(undefined)).toBe("0,00 m²")
    })

    it("formatMm: sin decimales, con mm", () => {
        expect(formatMm(954.4)).toBe("954 mm")
        expect(formatMm(undefined)).toBe("0 mm")
    })

    it("formatMeters: 2 decimales por defecto, con m", () => {
        expect(formatMeters(69.36)).toBe("69,36 m")
        expect(formatMeters(undefined)).toBe("0,00 m")
    })

    it("formatPercent: 1 decimal por defecto, con el símbolo separado", () => {
        expect(formatPercent(18.456)).toBe("18,5 %")
        expect(formatPercent(0)).toBe("0,0 %")
    })

    it("formatCount: 1 decimal por defecto, sin unidad", () => {
        expect(formatCount(10.55)).toBe("10,6")
        expect(formatCount(2)).toBe("2,0")
    })

    it("formatDate: dd/mm/aaaa es-CO", () => {
        expect(formatDate("2026-09-24T00:00:00")).toBe("24/9/2026")
        expect(formatDate(new Date(2026, 8, 24))).toBe("24/9/2026")
    })
})

it("formatLargoMm no redondea el medio milímetro", () => {
    expect(formatLargoMm(595.5)).toBe("595,5 mm")
    expect(formatLargoMm(1984)).toBe("1.984 mm")
})

it("medidaVidrio conserva el medio milímetro y redondea las demás fracciones", () => {
    expect([405.5, 1754, 287.3333].map(medidaVidrio)).toEqual(["405,5", "1754", "287"])
})

it("formatProductos nombra solo lo que hay, en singular o plural", () => {
    expect([formatProductos(0, 0), formatProductos(1, 0), formatProductos(0, 2), formatProductos(3, 1)]).toEqual([
        "0 ventanas",
        "1 ventana",
        "2 puertas",
        "3 ventanas y 1 puerta",
    ])
})
