import { execFileSync } from "node:child_process"
import { readFile } from "node:fs/promises"

import { expect, test, type Page } from "@playwright/test"
import { read, utils } from "xlsx"

import { crearProyecto, esperarGuardado } from "./helpers"

async function agregarPuerta(page: Page, nombre: string) {
    await page.getByText("Puerta abatible Alumina", { exact: true }).click()
    await page.getByLabel("Nombre").fill(nombre)
    await page.getByLabel("Ancho del vano (mm)").fill("654")
    await page.getByLabel("Alto del vano (mm)").fill("1984")
    await page.getByRole("button", { name: "Agregar puerta" }).click()
    await expect(page.getByRole("heading", { name: `P1 ${nombre}` })).toBeVisible()
}

// Texto del PDF con poppler (pdftotext), que debe estar instalado donde corre la suite.
const textoPdf = (ruta: string) => execFileSync("pdftotext", ["-layout", ruta, "-"], { encoding: "utf8" })

const pesos = (texto: string | null) => Number((texto ?? "").replace(/\D/g, ""))

test("un proyecto solo con puertas se cotiza: avisa los precios que faltan y suma los que se cargan", async ({ page }) => {
    await crearProyecto(page, "Obra solo puertas")
    await agregarPuerta(page, "Entrada")
    await page.getByRole("button", { name: "Cotizar" }).click()

    const aviso = page.getByRole("alert").filter({ hasText: "materiales de puerta sin precio" })
    await expect(aviso).toContainText("U-57 · Marco")
    await expect(aviso).toContainText("Bisagra Omega")

    const total = page.locator("tfoot tr td").last()
    await page.getByRole("tab", { name: "Vista Previa" }).click()
    await expect(page.getByRole("heading", { name: "Puertas del proyecto" })).toBeVisible()
    await expect(page.getByRole("row", { name: /01 Entrada · Puerta abatible Alumina/ })).toBeVisible()
    await expect(page.locator("tfoot tr")).toContainText(/TOTAL 1 puerta/i)
    const sinPrecios = pesos(await total.textContent())

    await page.getByRole("tab", { name: "Precios" }).click()
    await page.getByLabel("U-57 · Marco").fill("100000")
    await expect(aviso).not.toContainText("U-57 · Marco")
    for (const nombre of [
        "VP-1102 · Bastidor de la hoja",
        "Pisavidrio cuadrado",
        "Bisagra Omega",
        "Tornillo de bisagra",
        "Cerradura de palanca tubular KL",
        "Escuadra de ensamble",
        "Ángulo de arme",
        "Tornillo de instalación",
    ]) {
        await page.getByLabel(nombre).fill("1000")
    }
    await expect(aviso).toBeHidden()

    // 100.000 + 2×1.000 de perfiles y (4 + 32 + 1 + 4 + 2 + 8)×1.000 de accesorios, más 20 % de utilidad.
    await page.getByRole("tab", { name: "Vista Previa" }).click()
    const diferencia = pesos(await total.textContent()) - sinPrecios
    expect(Math.abs(diferencia - 153_000 * 1.2)).toBeLessThanOrEqual(1)
})

test("ventana y puerta juntas: salen las dos en la cotización, el PDF, el plan de corte y el Excel", async ({ page }, testInfo) => {
    await crearProyecto(page, "Obra mixta")
    await page.getByLabel("Nombre").fill("Sala")
    await page.getByLabel("Ancho (mm)").fill("1500")
    await page.getByLabel("Alto (mm)").fill("1200")
    await page.getByLabel("Color de aluminio").selectOption({ label: "Negro" })
    await page.getByRole("button", { name: "Agregar ventana" }).click()
    await agregarPuerta(page, "Entrada")

    const excel = page.waitForEvent("download")
    await page.getByRole("button", { name: "Exportar" }).click()
    const libro = read(await readFile((await (await excel).path()) ?? ""))
    expect(libro.SheetNames).toEqual(["Ventanas", "Puertas", "Resumen Perfiles"])
    const perfiles = utils.sheet_to_json<Record<string, unknown>>(libro.Sheets["Resumen Perfiles"]).map((fila) => String(fila.Perfil))
    expect(perfiles.some((perfil) => perfil.includes("U-57 · Marco"))).toBe(true)
    expect(perfiles).toContain("Negro · 8025 - Cabezal")

    await page.getByRole("tab", { name: "Optimización" }).click()
    const plan = page.waitForEvent("download")
    await page.getByRole("button", { name: "Descargar plan de corte" }).click()
    await (await plan).saveAs(testInfo.outputPath("plan.pdf"))

    await page.getByRole("button", { name: "Cotizar" }).click()
    await page.getByRole("tab", { name: "Contenido" }).click()
    await page.getByLabel("Cliente").fill("Cliente de prueba")
    await esperarGuardado(page)
    await page.getByRole("tab", { name: "Vista Previa" }).click()
    await expect(page.getByRole("heading", { name: "Ventanas y puertas del proyecto" })).toBeVisible()
    await expect(page.locator("tfoot tr")).toContainText(/TOTAL 1 ventana y 1 puerta/i)

    const cotizacion = page.waitForEvent("download")
    await page.getByRole("button", { name: "Descargar PDF" }).click()
    await (await cotizacion).saveAs(testInfo.outputPath("cotizacion.pdf"))
    const valorPuerta = await page.getByRole("row", { name: /02 Entrada/ }).getByRole("cell").last().textContent()
    const textoCotizacion = textoPdf(testInfo.outputPath("cotizacion.pdf"))
    // Solo los dígitos del valor: pdftotext no siempre recupera el punto de miles.
    const filaPuerta = textoCotizacion.split("\n").find((linea) => /02\s+Entrada/.test(linea))
    expect(pesos(filaPuerta?.split("$").at(-1) ?? null)).toBe(pesos(valorPuerta))
    const textoPlan = textoPdf(testInfo.outputPath("plan.pdf"))
    expect(textoPlan).toMatch(/P1\s+Entrada - Puerta\s+406 × 1754/)
    expect(textoPlan).toMatch(/P1\s+Marco vertical izquierdo\s+U-57 · Marco.*1\.984 mm\s+45° \/ 90°/)
    await expect(page.getByRole("list", { name: "Versiones del PDF" })).toContainText("1 ventana y 1 puerta")
})

test("Admin → Precios guarda los precios de la puerta", async ({ page }) => {
    await page.goto("/admin")
    await page.getByPlaceholder("Contraseña").fill("admin123")
    await page.locator("button[type=submit]").click()
    await page.getByRole("tab", { name: "Precios" }).click()
    await page.getByLabel("Bisagra Omega").fill("12000")
    await page.getByRole("button", { name: "Guardar Cambios" }).click()
    await expect(page.getByRole("button", { name: "Guardado!" })).toBeVisible()
    await page.reload()
    await page.getByRole("tab", { name: "Precios" }).click()
    await expect(page.getByLabel("Bisagra Omega")).toHaveValue("12000")
})

test("una puerta que deja de ser fabricable bloquea la cotización y los exportes en vez de salir incompletos", async ({ page }) => {
    await crearProyecto(page, "Obra imposible")
    await agregarPuerta(page, "Entrada")
    const url = page.url()
    await page.goto("/admin")
    await page.getByPlaceholder("Contraseña").fill("admin123")
    await page.locator("button[type=submit]").click()
    await page.getByRole("tab", { name: "Puerta Alumina" }).click()
    await page.locator("#puerta-descuentoAnchoVidrio").fill("900")
    await page.getByRole("button", { name: "Guardar Cambios" }).click()
    await expect(page.getByRole("button", { name: "Guardado!" })).toBeVisible()

    await page.goto(url)
    await expect(page.getByRole("alert").filter({ hasText: "P1 Entrada" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Exportar" })).toBeDisabled()
    await page.getByRole("button", { name: "Cotizar" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "falta el total" })).toContainText("P1 Entrada")
    await expect(page.getByRole("button", { name: "Descargar PDF" })).toBeDisabled()
})

test("un vidrio que no cabe en la lámina bloquea la copia de la lista para el proveedor", async ({ page }) => {
    await crearProyecto(page, "Obra alta")
    await page.getByText("Puerta abatible Alumina", { exact: true }).click()
    await page.getByLabel("Nombre").fill("Portón")
    await page.getByLabel("Ancho del vano (mm)").fill("1000")
    await page.getByLabel("Alto del vano (mm)").fill("4500")
    await page.getByRole("button", { name: "Agregar puerta" }).click()
    await page.getByRole("tab", { name: "Materiales" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "A la lista le faltan las láminas" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Copiar lista para el proveedor" })).toBeDisabled()
})
