import { inflateSync } from "node:zlib"

// Lector mínimo para los PDFs que genera react-pdf (texto embebido, TJ con glifos en hexadecimal).
// Evita depender de pdftotext, que no está en CI. Une el texto en el orden en que se dibuja.
const OBJETO = /(\d+) 0 obj\n([\s\S]*?)\nendobj/g

function leerObjetos(pdf: string): Map<string, string> {
    return new Map(Array.from(pdf.matchAll(OBJETO), ([, numero, cuerpo]) => [numero, cuerpo]))
}

function leerStream(objeto: string): string {
    const datos = objeto.match(/stream\n([\s\S]*)\nendstream/)?.[1] ?? ""
    return objeto.includes("/FlateDecode") ? inflateSync(Buffer.from(datos, "latin1")).toString("latin1") : datos
}

// Posición en la lista = glifo del subconjunto; el valor es el texto que le asigna ToUnicode.
function leerToUnicode(cmap: string): string[] {
    return Array.from(cmap.matchAll(/\[(.*?)\]/g)).flatMap(([, rango]) =>
        Array.from(rango.matchAll(/<([^>]*)>/g), ([, hex]) =>
            String.fromCharCode(...(hex.match(/[\da-f]{4}/gi) ?? []).map((unidad) => parseInt(unidad, 16))),
        ),
    )
}

export async function extraerTextoPdf(blob: Blob): Promise<string> {
    const pdf = Buffer.from(await blob.arrayBuffer()).toString("latin1")
    const objetos = leerObjetos(pdf)
    const glifosPorFuente = new Map<string, string[]>()
    for (const [, fuente, numero] of pdf.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
        const toUnicode = objetos.get(numero)?.match(/\/ToUnicode (\d+) 0 R/)?.[1]
        if (toUnicode) glifosPorFuente.set(fuente, leerToUnicode(leerStream(objetos.get(toUnicode) ?? "")))
    }

    let texto = ""
    for (const [, numero] of pdf.matchAll(/\/Contents (\d+) 0 R/g)) {
        let glifos: string[] = []
        for (const [, fuente, trozos] of leerStream(objetos.get(numero) ?? "").matchAll(/\/(F\d+) [\d.]+ Tf|\[(.*?)\] TJ/g)) {
            if (fuente) glifos = glifosPorFuente.get(fuente) ?? []
            else for (const [, hex] of trozos.matchAll(/<([\da-f]+)>/gi)) {
                texto += (hex.match(/.{4}/g) ?? []).map((glifo) => glifos[parseInt(glifo, 16)] ?? "").join("")
            }
        }
    }
    return texto
}
