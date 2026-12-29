"use client"

import type React from "react"
import { useRef } from "react"

import { NumberInput } from "@/components/common/NumberInput"
import { esPorcentajeValido } from "@/lib/precios"

interface PorcentajeInputProps<T extends number | undefined>
    extends Omit<React.ComponentProps<typeof NumberInput>, "value" | "onValueChange" | "onFocus" | "min" | "max"> {
    value: T
    // Lo que se muestra mientras no hay valor propio.
    habitual?: number
    onValueChange: (value: number | T) => void
}

// Al teclear 125 pasan antes 1 y 12, que son válidos: sin volver al valor que había al entrar
// al campo, un error de tecleo dejaría aplicado un 12 %.
export function PorcentajeInput<T extends number | undefined>({ value, habitual, onValueChange, ...props }: PorcentajeInputProps<T>) {
    const valorAlEntrar = useRef(value)

    return (
        <NumberInput
            {...props}
            min={0}
            max={100}
            value={value ?? habitual}
            onFocus={() => {
                valorAlEntrar.current = value
            }}
            onValueChange={(valor) => onValueChange(esPorcentajeValido(valor) ? valor : valorAlEntrar.current)}
        />
    )
}
