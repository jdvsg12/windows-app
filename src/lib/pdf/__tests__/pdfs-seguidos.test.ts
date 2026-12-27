import { readFile } from "node:fs/promises"
import { Document, Page, Text } from "@react-pdf/renderer"
import { createElement } from "react"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { crearCotizacionPdf } from "@/components/pdf/CotizacionPdf"
import { crearPlanCortePdf } from "@/components/pdf/PlanCortePdf"
import { generarBlobPdf } from "@/lib/pdf/descargar"
import { FUENTE_PDF } from "@/lib/pdf/estilos"
import type { DocumentoCotizacion, DocumentoPlanCorte } from "@/lib/types"
import { extraerTextoPdf } from "./texto-pdf"

const ORIGEN = "http://localhost"

// La "Á" es un glifo compuesto que usa la "A": con fontkit 2, embeberla en el primer PDF dejaba
// la "A" sin su carácter en la caché de la fuente, y los PDFs siguientes la perdían.
const planCorte: DocumentoPlanCorte = {
    proyecto: "Casa Ágil",
    fecha: "17 de octubre de 2026",
    laminas: [],
    perfiles: [],
    piezasPuertas: [],
    listaMaestra: [],
    totales: { laminasPorGrupo: [], piezas: 0, areaNetaM2: 0, bordeadoM: 0, cantos: 0, mermaPct: null, barrasPorColor: [] },
}

const cotizacion: DocumentoCotizacion = {
    empresa: {
        nombre: "Aluminios Ángel",
        nit: "900.000.000-0",
        direccion: "Avenida 1",
        ciudad: "Armenia",
        telefonos: "300 000 0000",
        email: "taller@example.com",
        representante: "Representante",
        cedula: "1.000.000",
        datosBancarios: "Ahorros 000",
    },
    cliente: "Ana López",
    proyecto: "Casa Ágil",
    fecha: "Armenia, 17 de octubre de 2026",
    direccionObra: "Avenida 2",
    tiempoEntrega: "25 días hábiles",
    validez: "15 días hábiles",
    descripcion: "",
    mostrarMedidas: true,
    mostrarValores: false,
    filas: [
        { id: "v1", producto: "ventana", nombre: "Sala", tipo: "1 Móvil + 1 Fija", especificaciones: ["Aluminio Negro"], ancho: 1500, alto: 1200, area: 1.8, valor: null },
    ],
    productos: [],
    areaTotal: 1.8,
    total: null,
}

describe("varios PDFs en la misma sesión", () => {
    beforeAll(() => {
        vi.stubGlobal("window", { location: { origin: ORIGEN } })
        vi.stubGlobal("fetch", async (url: string) => {
            const { origin, pathname } = new URL(url)
            if (origin !== ORIGEN) throw new Error(`Fuente fuera de la app: ${url}`)
            return new Response(await readFile(`public${pathname}`))
        })
    })
    afterAll(() => {
        vi.unstubAllGlobals()
    })

    it("una letra sola se conserva después de un PDF que solo la usó con tilde", async () => {
        const pdfConTexto = (texto: string) =>
            generarBlobPdf(createElement(Document, null, createElement(Page, { style: { fontFamily: FUENTE_PDF } }, createElement(Text, null, texto))))

        expect(await extraerTextoPdf(await pdfConTexto("Á"))).toBe("Á")
        expect(await extraerTextoPdf(await pdfConTexto("A"))).toBe("A")
    })

    it("la cotización conserva todas sus letras después del plan de corte", async () => {
        await generarBlobPdf(crearPlanCortePdf(planCorte))

        for (const orden of ["segundo", "tercero"]) {
            const blob = await generarBlobPdf(crearCotizacionPdf(cotizacion))
            const texto = await extraerTextoPdf(blob)
            expect(texto, orden).toContain("Avenida 1 • Armenia")
            expect(texto, orden).toContain("Atención:")
            expect(texto, orden).toContain("Aluminio Negro")
        }
    })
})
