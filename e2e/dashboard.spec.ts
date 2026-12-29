import { expect, test, type Page } from "@playwright/test"

import { crearProyecto } from "./helpers"

async function agregarPuerta(page: Page, nombre: string) {
    await page.getByText("Puerta abatible Alumina", { exact: true }).click()
    await page.getByLabel("Nombre").fill(nombre)
    await page.getByLabel("Ancho del vano (mm)").fill("1000")
    await page.getByLabel("Alto del vano (mm)").fill("2000")
    await page.getByRole("button", { name: "Agregar puerta" }).click()
    await expect(page.getByRole("heading", { name: `P1 ${nombre}` })).toBeVisible()
}

test("dashboard: las puertas cuentan en los totales, el área y la tarjeta del proyecto", async ({ page }, testInfo) => {
    await crearProyecto(page, "Obra mixta")
    await page.getByLabel("Nombre").fill("Sala")
    await page.getByLabel("Ancho (mm)").fill("1500")
    await page.getByLabel("Alto (mm)").fill("1200")
    await page.getByRole("button", { name: "Agregar ventana" }).click()
    await expect(page.getByRole("heading", { name: "V1 Sala" })).toBeVisible()
    await agregarPuerta(page, "Entrada")

    await crearProyecto(page, "Obra solo puerta")
    await agregarPuerta(page, "Patio")

    await page.goto("/")
    await expect(page.getByRole("link", { name: /^Obra mixta/ })).toContainText("1 ventana y 1 puerta")
    await expect(page.getByRole("link", { name: /^Obra solo puerta/ })).toContainText("1 puerta")
    await expect(page.getByRole("link", { name: /^Obra solo puerta/ })).not.toContainText("ventana")

    // 1 ventana + 2 puertas; 1,8 + 2 + 2 m²; 3 productos en 2 proyectos.
    const main = page.getByRole("main")
    await expect(main).toContainText("Ventanas y Puertas3")
    await expect(main).toContainText("Área Total5,8m²")
    await expect(main).toContainText("Promedio por Proyecto1,5productos")
    await page.screenshot({ path: testInfo.outputPath("dashboard.png"), fullPage: true })
})
