import { execFileSync } from "node:child_process"

import { expect, test, type Locator, type Page } from "@playwright/test"

import { crearProyecto } from "./helpers"

async function agregarVentana(page: Page) {
    await page.getByLabel("Nombre").fill("Sala")
    await page.getByLabel("Ancho (mm)").fill("1500")
    await page.getByLabel("Alto (mm)").fill("1200")
    await page.getByRole("button", { name: "Agregar ventana" }).click()
    await page.getByRole("button", { name: "Cotizar" }).click()
    await expect(page).toHaveURL(/\/cotizador\?id=/)
}

// 25 % es el descuento propio de la prueba: ni la palabra ni la cifra pueden llegar al cliente.
const REVELA_DESCUENTO = /descuento|proveedor|25\s*%/i

// Tecla por tecla, como una persona: los valores intermedios (1, 12) sí son válidos.
async function teclear(campo: Locator, texto: string) {
    await campo.focus()
    await campo.press("ControlOrMeta+a")
    await campo.pressSequentially(texto)
    await campo.blur()
}

const pesos = (texto: string | null) => Number((texto ?? "").replace(/\D/g, ""))

async function totalCotizado(page: Page): Promise<number> {
    await page.getByRole("tab", { name: "Vista Previa" }).click()
    const total = page.locator("tfoot tr td").last()
    await expect(total).toContainText("$")
    await expect(page.getByRole("tabpanel")).not.toContainText(REVELA_DESCUENTO)
    return pesos(await total.textContent())
}

test("el descuento de proveedor solo baja el precio del proyecto que lo pide", async ({ page }, testInfo) => {
    await page.goto("/admin")
    await page.getByPlaceholder("Contraseña").fill("admin123")
    await page.locator("button[type=submit]").click()
    await page.getByRole("tab", { name: "Precios" }).click()
    const habitual = page.getByLabel("Descuento de proveedor (%)")
    await habitual.fill("10")
    await habitual.blur()
    await teclear(habitual, "125")
    await expect(habitual).toHaveValue("10")
    await page.getByRole("button", { name: "Guardar Cambios" }).click()
    await expect(page.getByRole("button", { name: "Guardado!" })).toBeVisible()

    await crearProyecto(page, "Obra rebajada")
    await agregarVentana(page)
    const url = page.url()

    const campo = page.getByLabel("Descuento de proveedor en esta cotización (%)")
    const interruptor = page.getByRole("switch", { name: "Bajar el precio al cliente" })
    const conservado = await totalCotizado(page)

    await page.getByRole("tab", { name: "Precios" }).click()
    await expect(campo).toHaveValue("10")
    await expect(page.getByText("Ganancia del taller (utilidad + ahorro):")).toBeVisible()
    await campo.fill("0")
    await interruptor.click()
    const sinDescuento = await totalCotizado(page)
    expect(conservado).toBe(sinDescuento)

    await page.getByRole("tab", { name: "Precios" }).click()
    await page.getByRole("button", { name: "Usar el habitual" }).click()
    await expect(campo).toHaveValue("10")
    await expect(page.getByText("Descuento de proveedor (10%):")).toBeVisible()
    const rebajado = await totalCotizado(page)
    expect(rebajado).toBeLessThan(sinDescuento)

    await page.getByRole("tab", { name: "Precios" }).click()
    // Fuera de rango no se aplica ni se ajusta a 100: vuelve al habitual, o al propio si ya había.
    await teclear(campo, "125")
    await expect(campo).toHaveValue("10")
    await expect(page.getByRole("button", { name: "Usar el habitual" })).toBeHidden()
    await teclear(campo, "25")
    await expect(campo).toHaveValue("25")
    await teclear(campo, "125")
    await expect(campo).toHaveValue("25")
    const propio = await totalCotizado(page)
    expect(propio).toBeLessThan(rebajado)

    await page.reload()
    await page.getByRole("tab", { name: "Precios" }).click()
    await expect(interruptor).toBeChecked()
    await expect(campo).toHaveValue("25")
    expect(await totalCotizado(page)).toBe(propio)

    const descarga = page.waitForEvent("download")
    await page.getByRole("button", { name: "Descargar PDF" }).click()
    const ruta = testInfo.outputPath("cotizacion.pdf")
    await (await descarga).saveAs(ruta)
    const textoPdf = execFileSync("pdftotext", ["-layout", ruta, "-"], { encoding: "utf8" })
    expect(textoPdf).not.toMatch(REVELA_DESCUENTO)
    expect(textoPdf.replace(/\D/g, "")).toContain(String(propio))

    await crearProyecto(page, "Obra corriente")
    await agregarVentana(page)
    await page.getByRole("tab", { name: "Precios" }).click()
    await expect(interruptor).not.toBeChecked()
    await expect(campo).toHaveValue("10")
    expect(await totalCotizado(page)).toBe(sinDescuento)

    await page.goto(url)
    await page.getByRole("tab", { name: "Precios" }).click()
    await expect(interruptor).toBeChecked()
    await expect(campo).toHaveValue("25")
})

test("si el almacenamiento está lleno, avisa que el descuento no se guardó", async ({ page }) => {
    await crearProyecto(page, "Obra sin espacio")
    await agregarVentana(page)
    await page.getByRole("tab", { name: "Precios" }).click()
    await page.evaluate(() => {
        Storage.prototype.setItem = () => {
            throw new DOMException("lleno", "QuotaExceededError")
        }
    })
    await page.getByRole("switch", { name: "Bajar el precio al cliente" }).click()
    const aviso = page.getByRole("alert").filter({ hasText: "No se pudo guardar el descuento" })
    await expect(aviso).toBeVisible()
    await page.getByRole("tab", { name: "Vista Previa" }).click()
    await expect(aviso).toBeVisible()
})
