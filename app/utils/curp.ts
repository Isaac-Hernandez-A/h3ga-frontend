// Mismo formato que valida el backend: 4 letras, fecha AAMMDD con mes 01–12 y día 01–31, sexo H/M, entidad y consonantes (5 letras),
// homoclave (letra o dígito) y dígito verificador. No comprueba que el día exista en el mes, igual que el backend.
export const CURP_FORMATO = /^[A-ZÑ]{4}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[HM][A-Z]{5}[A-Z0-9]\d$/
