import { describe, expect, it } from "vitest"
import { z } from "zod"

import { ConfiguracionPreciosSchema, ProyectoSchema } from "@/lib/schemas"
import { DOCUMENTOS } from "@/lib/repositorios/documentos"

const proyecto = (cambios: Record<string, unknown> = {}) => ({
    id: "p1",
    nombre: "Obra",
    cliente: "",
    fechaCreacion: "2026-10-01T12:00:00.000Z",
    ventanas: [],
    duracionMeses: 2,
    transporte: 50000,
    ...cambios,
})

describe("ProyectoSchema · datos dañados por el formulario", () => {
    // Un campo numérico vacío daba NaN, que JSON guarda como null.
    it("transporte null se repara a 0 en vez de invalidar el proyecto", () => {
        expect(ProyectoSchema.parse(proyecto({ transporte: null })).transporte).toBe(0)
    })

    it("duración null o 0 se repara a 1 mes", () => {
        expect(ProyectoSchema.parse(proyecto({ duracionMeses: null })).duracionMeses).toBe(1)
        expect(ProyectoSchema.parse(proyecto({ duracionMeses: 0 })).duracionMeses).toBe(1)
    })

    it("un proyecto con transporte null ya no hace desaparecer a los demás", () => {
        const guardados = [proyecto({ id: "a" }), proyecto({ id: "b", transporte: null })]
        const resultado = z.array(ProyectoSchema).safeParse(guardados)
        expect(resultado.success).toBe(true)
        expect(resultado.data?.map((p) => p.id)).toEqual(["a", "b"])
    })

    it("los valores válidos no cambian", () => {
        const { duracionMeses, transporte } = ProyectoSchema.parse(proyecto())
        expect({ duracionMeses, transporte }).toEqual({ duracionMeses: 2, transporte: 50000 })
    })
})

describe("ProyectoSchema · descuento de proveedor", () => {
    it("un proyecto de antes del campo no traslada el descuento al cliente", () => {
        expect(ProyectoSchema.parse(proyecto()).descuentoProveedor).toEqual({ bajaPrecioCliente: false })
    })

    it.each([null, 150])("un porcentaje %s se descarta sin perder el resto", (porcentaje) => {
        const resultado = ProyectoSchema.parse(proyecto({ descuentoProveedor: { porcentaje, bajaPrecioCliente: true } }))
        expect(resultado.descuentoProveedor).toEqual({ bajaPrecioCliente: true })
        expect(resultado.transporte).toBe(50000)
    })

    it("el campo en null se repara sin perder el proyecto", () => {
        expect(ProyectoSchema.parse(proyecto({ descuentoProveedor: null })).descuentoProveedor).toEqual({ bajaPrecioCliente: false })
    })
})

describe("ConfiguracionPreciosSchema · descuento de proveedor", () => {
    it.each([null, -5, 150])("un valor guardado %s queda en 0 sin perder los demás precios", (descuentoProveedor) => {
        const guardado = { ...DOCUMENTOS.precios.predeterminado, precioCabezal: 12345, descuentoProveedor }
        const precios = ConfiguracionPreciosSchema.parse(guardado)
        expect(precios.descuentoProveedor).toBe(0)
        expect(precios.precioCabezal).toBe(12345)
    })
})
