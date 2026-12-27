import { describe, expect, it } from "vitest"

import { calcularPlanCorte } from "@/lib/calculo/plan"
import { armarHojasExcel } from "@/lib/exportar-excel"
import { armarDocumentoPlanCorte } from "@/lib/pdf/plan-corte-modelo"
import { preciosPuertaSinCargar } from "@/lib/precios"
import { DocumentoPlanCorteSchema } from "@/lib/schemas"
import { DESCUNTOS_DEFAULT, type Puerta, type Ventana } from "@/lib/types"
import { VENTANAS_8025 } from "./fixtures/ventanas-8025"

const puerta: Puerta = {
    id: "p1",
    nombre: "Entrada",
    producto: "alumina_europeo",
    ancho: 654,
    alto: 1984,
    colorAluminio: "natural",
    calibreVidrio: 4,
    colorVidrio: "incoloro",
    sandblasting: false,
}
const ventana: Ventana = { ...VENTANAS_8025.find((v) => v.nombre === "3hojas-tipica")!, colorAluminio: "negro" }

const planDe = (ventanas: Ventana[], puertas: Puerta[]) =>
    calcularPlanCorte({
        ventanas,
        puertas,
        descuentos: DESCUNTOS_DEFAULT,
        precios: { tamanoLamina: "2440x3660", kerfVidrio: 0, minRestoVidrio: 200 },
    })

function documentoDe(ventanas: Ventana[], puertas: Puerta[]) {
    const plan = planDe(ventanas, puertas)
    return armarDocumentoPlanCorte({
        proyecto: "Obra",
        laminas: plan.laminasVidrio,
        perfiles: plan.optimizacion,
        barrasPuertas: plan.puertas.barras,
        puertas: plan.puertas.puertas,
        hoy: new Date(2026, 9, 17),
    })
}

describe("plan de corte en PDF con puertas", () => {
    it("las barras de puerta van en metros, con el corte de sierra descontado del sobrante", () => {
        const documento = documentoDe([], [puerta])
        expect(documento.perfiles.map(({ color, perfil }) => [color, perfil])).toEqual([
            [null, "U-57 · Marco"],
            [null, "VP-1102 · Bastidor de la hoja"],
            [null, "Pisavidrio cuadrado"],
        ])
        expect(documento.perfiles[0]).toMatchObject({ barras: [{ cortes: [1.984, 1.984, 0.654], sobrante: 1.366 }], metrosUsados: 4.622 })
        expect(documento.totales.barrasPorColor).toEqual([{ color: null, barras: 3, metros: expect.closeTo(13.954, 6) }])
        expect(DocumentoPlanCorteSchema.parse(documento)).toEqual(documento)
    })

    it("lista cada pieza con su largo y sus ángulos", () => {
        const { piezasPuertas } = documentoDe([], [puerta])
        expect(piezasPuertas).toHaveLength(11)
        expect(piezasPuertas[1]).toEqual({
            codigo: "P1",
            color: "Natural (anodizado mate)",
            perfil: "U-57 · Marco",
            pieza: "Marco vertical izquierdo",
            longitud: 1984,
            cortes: [45, 90],
        })
    })

    it("con ventana y puerta de distinto color, todos los perfiles dicen el suyo", () => {
        const colores = new Set(documentoDe([ventana], [puerta]).perfiles.map(({ color }) => color))
        expect(colores).toEqual(new Set(["Negro", "Natural (anodizado mate)"]))
    })
})

describe("Excel con puertas", () => {
    const hojas = (ventanas: Ventana[], puertas: Puerta[]) => {
        const plan = planDe(ventanas, puertas)
        return armarHojasExcel({ ventanas, puertas, optimizacion: plan.optimizacion, barrasPuertas: plan.puertas.barras })
    }

    it("solo puertas: hoja Puertas y sus perfiles en el resumen", () => {
        const [puertas, perfiles] = hojas([], [puerta])
        expect(puertas).toMatchObject({ nombre: "Puertas", filas: [{ Código: "P1", Nombre: "Entrada", "Ancho del vano (mm)": 654 }] })
        expect(perfiles.filas[0]).toEqual({ Perfil: "U-57 · Marco", "Barras de 6m": 1, "Metros Usados": "4.622" })
    })

    it("solo ventanas: las mismas hojas de siempre; con las dos, una hoja más", () => {
        expect(hojas([ventana], []).map(({ nombre }) => nombre)).toEqual(["Ventanas", "Resumen Perfiles"])
        expect(hojas([ventana], [puerta]).map(({ nombre }) => nombre)).toEqual(["Ventanas", "Puertas", "Resumen Perfiles"])
    })
})

describe("precios de puerta sin cargar", () => {
    it("nombra los que faltan y ninguno cuando están todos", () => {
        const preciosPerfilPuerta = { "U-57": 1, "VP-1102": 1, "PISAVIDRIO-CUADRADO": 1 }
        const preciosAccesorioPuerta = {
            bisagraOmega: 1,
            tornilloBisagra: 1,
            cerraduraKL: 1,
            escuadraEnsamble: 1,
            anguloArme: 1,
            tornilloInstalacion: 1,
        }
        expect(preciosPuertaSinCargar({ preciosPerfilPuerta: {}, preciosAccesorioPuerta: {} }, { tornillosInstalacion: 8 })).toHaveLength(9)
        expect(preciosPuertaSinCargar({ preciosPerfilPuerta, preciosAccesorioPuerta: { ...preciosAccesorioPuerta, cerraduraKL: 0 } }, { tornillosInstalacion: 8 })).toEqual([
            "Cerradura de palanca tubular KL",
        ])
        expect(preciosPuertaSinCargar({ preciosPerfilPuerta, preciosAccesorioPuerta }, { tornillosInstalacion: 8 })).toEqual([])
        const sinTornillo = { ...preciosAccesorioPuerta, tornilloInstalacion: 0 }
        expect(preciosPuertaSinCargar({ preciosPerfilPuerta, preciosAccesorioPuerta: sinTornillo }, { tornillosInstalacion: 0 })).toEqual([])
    })
})
