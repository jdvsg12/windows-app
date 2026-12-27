import { describe, expect, it } from "vitest"

import { PORCENTAJE_ANTICIPO, metrosDesdeMm, numeroItem, resumenPago, resumenProductos, textoFormaPago, tituloProductos } from "@/lib/pdf/cotizacion-formato"

describe("formato de la cotización", () => {
    it("anticipo del 60 % y saldo del 40 %", () => {
        expect(PORCENTAJE_ANTICIPO).toBe(60)
        expect(resumenPago(9_399_097)).toEqual({ anticipo: 5_639_458, saldo: 3_759_639 })
    })

    it("anticipo y saldo suman el total exacto aunque haya redondeo", () => {
        const { anticipo, saldo } = resumenPago(1_001) ?? { anticipo: 0, saldo: 0 }
        expect(anticipo + saldo).toBe(1_001)
    })

    it("sin total no hay resumen de pago", () => {
        expect(resumenPago(null)).toBeNull()
    })

    it("medidas en metros con coma decimal", () => {
        expect(metrosDesdeMm(2050)).toBe("2,05 m")
        expect(metrosDesdeMm(1000)).toBe("1,00 m")
        expect(metrosDesdeMm(985)).toBe("0,99 m")
    })

    it("ítems con dos cifras", () => {
        expect(numeroItem(0)).toBe("01")
        expect(numeroItem(11)).toBe("12")
    })

    it("forma de pago: con valores lleva los montos, sin valores solo los porcentajes", () => {
        expect(textoFormaPago({ anticipo: 600, saldo: 400 })).toBe(
            "Anticipo del 60 % ($600). Saldo del 40 % ($400): pagos parciales según avance de la obra.",
        )
        expect(textoFormaPago(null)).toBe("Anticipo del 60 %. Saldo: pagos parciales según avance de la obra.")
    })

    it("nombra los productos según lo que lleva la cotización", () => {
        const fila = (producto: "ventana" | "puerta") =>
            ({ id: "x", producto, nombre: "", tipo: "", especificaciones: [], ancho: 1, alto: 1, area: 1, valor: 1 })
        const [v, p] = [fila("ventana"), fila("puerta")]
        expect(resumenProductos([v, v, v])).toBe("3 ventanas")
        expect(resumenProductos([p])).toBe("1 puerta")
        expect(resumenProductos([v, p, p])).toBe("1 ventana y 2 puertas")
        expect([[v], [p], [v, p]].map(tituloProductos)).toEqual([
            "Ventanas del proyecto",
            "Puertas del proyecto",
            "Ventanas y puertas del proyecto",
        ])
    })
})
