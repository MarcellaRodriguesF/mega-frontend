import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatCnpj, hasCnpjShape, isValidCnpj, unformatCnpj } from "./format-cnpj";

describe("máscara e validação de CNPJ no formulário", () => {
  it("aplica a máscara a CNPJ numérico e alfanumérico (maiúsculas)", () => {
    assert.equal(formatCnpj("00000000000191"), "00.000.000/0001-91");
    assert.equal(formatCnpj("12abc34501de35"), "12.ABC.345/01DE-35");
    assert.equal(formatCnpj("12abc"), "12.ABC");
  });

  it("não aceita letras nos dígitos verificadores", () => {
    assert.equal(unformatCnpj("12ABC34501DEXY"), "12ABC34501DE");
    assert.equal(hasCnpjShape("12ABC34501DE"), false);
  });

  it("valida os dígitos verificadores (exemplo oficial da Receita)", () => {
    assert.equal(isValidCnpj("12.ABC.345/01DE-35"), true);
    assert.equal(isValidCnpj("00.000.000/0001-91"), true);
    assert.equal(isValidCnpj("00.000.000/0001-92"), false);
    assert.equal(isValidCnpj("11.111.111/1111-11"), false);
  });
});
