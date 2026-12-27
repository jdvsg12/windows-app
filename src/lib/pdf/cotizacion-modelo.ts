import { format, isValid } from "date-fns"
import { es } from "date-fns/locale"

import { PUERTA_ALUMINA } from "../catalogo-alumina"
import { textoAFecha } from "../contenido-cotizacion"
import type { ContenidoCotizacionFormValues } from "../schemas"
import {
    especificacionesPuerta,
    especificacionesVentana,
    getCerraduraLabel,
    getRodachinaLabel,
    getTipoVentanaLabel,
    type ConfiguracionEmpresa,
    type CostosCalculadosCotizador,
    type DocumentoCotizacion,
    type FotosProductos,
    type ProductoCotizacion,
    type Proyecto,
    type Ventana,
} from "../types"

export interface EntradaDocumentoCotizacion {
    proyecto: Proyecto
    empresa: ConfiguracionEmpresa
    costos: CostosCalculadosCotizador | null
    contenido: ContenidoCotizacionFormValues
    // Catálogo de Admin → Fotos. Sin catálogo la cotización sale sin fotos.
    fotos?: FotosProductos
}

export const claveProducto = (familia: "cerradura" | "rodachina", tipo: string): string => `${familia}:${tipo}`

// Una foto por tipo usado, en el orden en que aparecen las ventanas; solo los que tienen foto.
export function productosConFoto(proyecto: Proyecto, fotos: FotosProductos | undefined): ProductoCotizacion[] {
    if (!fotos) return []
    const productos = new Map<string, ProductoCotizacion>()
    for (const ventana of proyecto.ventanas) {
        const cerradura = ventana.cerradura && fotos.cerraduras[ventana.cerradura]
        if (ventana.cerradura && cerradura) {
            productos.set(claveProducto("cerradura", ventana.cerradura), {
                clave: claveProducto("cerradura", ventana.cerradura),
                nombre: cerradura.nombre || `Cerradura ${getCerraduraLabel(ventana.cerradura)}`,
                imagen: cerradura.imagen,
            })
        }
        const rodachina = ventana.rodachina && fotos.rodachinas[ventana.rodachina]
        if (ventana.rodachina && rodachina) {
            productos.set(claveProducto("rodachina", ventana.rodachina), {
                clave: claveProducto("rodachina", ventana.rodachina),
                nombre: rodachina.nombre || `Rodachina ${getRodachinaLabel(ventana.rodachina)}`,
                imagen: rodachina.imagen,
            })
        }
    }
    return [...productos.values()]
}

// Una sola fuente para la vista previa y el PDF: lo que decide qué se imprime vive aquí, no en cada renderizador.
export function armarDocumentoCotizacion({
    proyecto,
    empresa,
    costos,
    contenido,
    fotos,
}: EntradaDocumentoCotizacion): DocumentoCotizacion {
    const valores = new Map(costos?.valoresPorProducto.map((valor) => [valor.id, valor]))
    // El área sale de las medidas: sin costeo la cotización todavía puede llevarla, sin valores.
    const costoDe = ({ id, ancho, alto }: Pick<Ventana, "id" | "ancho" | "alto">) => ({
        area: valores.get(id)?.area ?? (ancho * alto) / 1_000_000,
        valor: valores.get(id)?.valor ?? null,
    })
    const fecha = textoAFecha(contenido.fecha)

    return {
        empresa,
        // "Girardot, 17 de octubre de 2026". Una fecha inválida no puede tumbar la vista previa: sale sin fecha.
        fecha: [empresa.ciudad.trim(), isValid(fecha) ? format(fecha, "PPP", { locale: es }) : ""].filter(Boolean).join(", "),
        cliente: contenido.cliente,
        direccionObra: contenido.direccion,
        proyecto: proyecto.nombre,
        descripcion: contenido.descripcion,
        tiempoEntrega: contenido.tiempoEntrega,
        validez: contenido.validez,
        mostrarMedidas: contenido.mostrarMedidas,
        // Sin costeo no hay valores que mostrar, aunque la opción esté activa.
        mostrarValores: contenido.mostrarValores && costos !== null,
        filas: [
            ...proyecto.ventanas.map((ventana) => ({
                id: ventana.id,
                producto: "ventana" as const,
                nombre: ventana.nombre,
                tipo: getTipoVentanaLabel(ventana.tipoVentana),
                especificaciones: especificacionesVentana(ventana),
                ancho: ventana.ancho,
                alto: ventana.alto,
                ...costoDe(ventana),
            })),
            ...proyecto.puertas.map((puerta) => ({
                id: puerta.id,
                producto: "puerta" as const,
                nombre: puerta.nombre,
                tipo: PUERTA_ALUMINA.nombre,
                especificaciones: especificacionesPuerta(puerta),
                ancho: puerta.ancho,
                alto: puerta.alto,
                ...costoDe(puerta),
            })),
        ],
        productos: productosConFoto(proyecto, fotos),
        areaTotal: costos?.areaTotal ?? null,
        total: costos?.total ?? null,
    }
}
