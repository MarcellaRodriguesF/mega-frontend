import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addDays,
  addMinutesToTime,
  dateTimeToDisplay,
  isValidTime,
  joinDateTime,
  maskTime,
  monthRange,
  splitDateTime,
  addMonths,
  displayToIso,
  isOutOfRange,
  isoToDisplay,
  isValidIso,
  maskDisplay,
  monthGrid,
  todayIso,
} from "./date-utils";

test("valida datas de calendário reais", () => {
  assert.equal(isValidIso("2026-02-28"), true);
  assert.equal(isValidIso("2028-02-29"), true, "ano bissexto");
  assert.equal(isValidIso("2026-02-29"), false);
  assert.equal(isValidIso("2026-13-01"), false);
  assert.equal(isValidIso("2026-04-31"), false);
  assert.equal(isValidIso("26-04-01"), false);
});

test("converte entre AAAA-MM-DD e DD/MM/AAAA sem fuso horário", () => {
  assert.equal(isoToDisplay("2026-12-21"), "21/12/2026");
  assert.equal(isoToDisplay("2026-12-21T00:00:00.000Z"), "21/12/2026", "aceita o retorno DATE da API");
  assert.equal(isoToDisplay(""), "");
  assert.equal(displayToIso("01/01/2027"), "2027-01-01");
  assert.equal(displayToIso("31/02/2027"), null);
  assert.equal(displayToIso("1/1/2027"), null);
});

test("máscara de digitação", () => {
  assert.equal(maskDisplay("2"), "2");
  assert.equal(maskDisplay("211"), "21/1");
  assert.equal(maskDisplay("21122026"), "21/12/2026");
  assert.equal(maskDisplay("21/12/2026xx"), "21/12/2026");
  assert.equal(maskDisplay("211220269"), "21/12/2026", "limita a 8 dígitos");
});

test("aritmética de datas atravessa mês e ano", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28", "ajusta para o último dia");
  assert.equal(addMonths("2026-12-15", 1), "2027-01-15");
  assert.equal(addMonths("2026-03-15", -12), "2025-03-15");
});

test("grade do mês começa no domingo e cobre 6 semanas", () => {
  const grid = monthGrid(2026, 11); // dezembro de 2026 começa numa terça
  assert.equal(grid.length, 42);
  assert.equal(grid[0].iso, "2026-11-29");
  assert.equal(grid[2].iso, "2026-12-01");
  assert.equal(grid[2].inMonth, true);
  assert.equal(grid.filter((cell) => cell.inMonth).length, 31);
});

test("limites inclusivos", () => {
  assert.equal(isOutOfRange("2026-12-21", "2026-12-21", "2026-12-31"), false);
  assert.equal(isOutOfRange("2026-12-20", "2026-12-21"), true);
  assert.equal(isOutOfRange("2027-01-01", undefined, "2026-12-31"), true);
});

test("hoje usa o relógio local", () => {
  assert.equal(todayIso(new Date(2026, 11, 21, 23, 59)), "2026-12-21");
});

test("valida e mascara a hora", () => {
  assert.equal(isValidTime("23:59"), true);
  assert.equal(isValidTime("24:00"), false);
  assert.equal(isValidTime("12:60"), false);
  assert.equal(isValidTime("9:30"), false);
  assert.equal(maskTime("0930"), "09:30");
  assert.equal(maskTime("09:3a"), "09:3");
  assert.equal(maskTime("12345"), "12:34");
});

test("soma minutos sem trocar de dia", () => {
  assert.equal(addMinutesToTime("23:59", 1), "00:00");
  assert.equal(addMinutesToTime("00:00", -1), "23:59");
  assert.equal(addMinutesToTime("", 60), "01:00");
});

test("separa e junta data e hora sem conversão de fuso", () => {
  assert.deepEqual(splitDateTime("2026-12-31T23:45"), { date: "2026-12-31", time: "23:45" });
  assert.deepEqual(splitDateTime(""), { date: "", time: "" });
  assert.equal(joinDateTime("2026-12-31", "23:45"), "2026-12-31T23:45");
  assert.equal(joinDateTime("2026-12-31", "23:4"), "");
  assert.equal(joinDateTime("2026-02-30", "10:00"), "");
  assert.equal(dateTimeToDisplay("2026-01-05T08:07"), "05/01/2026 08:07");
});

test("intervalo do mês: primeiro ao último dia, inclusive fevereiro bissexto", () => {
  assert.deepEqual(monthRange("2026-12-22"), { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(monthRange("2028-02-10"), { from: "2028-02-01", to: "2028-02-29" });
  assert.deepEqual(monthRange("2026-04-30"), { from: "2026-04-01", to: "2026-04-30" });
});
