import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError } from "./api-client";
import { applyApiFieldErrors, describeApiError, submitWithApiErrors } from "./error-messages";

const validation = new ApiError("Os dados enviados são inválidos.", 422, {
  code: "VALIDATION_ERROR",
  details: [
    { field: "address.zipCode", message: "O CEP deve conter 8 números." },
    { field: "tradeName", message: "Informe o nome fantasia." },
  ],
});

describe("mensagens de erro da API", () => {
  it("validação cita os campos com nome amigável", () => {
    assert.equal(describeApiError(validation), "CEP: O CEP deve conter 8 números. · Nome fantasia: Informe o nome fantasia.");
  });

  it("código conhecido usa a mensagem padronizada; desconhecido usa a da API", () => {
    assert.equal(describeApiError(new ApiError("x", 403, { code: "FORBIDDEN" })), "Você não tem permissão para realizar esta ação.");
    assert.equal(describeApiError(new ApiError("Chamado não encontrado.", 404, { code: "TICKET_NOT_FOUND" })), "Chamado não encontrado.");
  });

  it("falha de rede e erro desconhecido têm mensagens próprias", () => {
    assert.match(describeApiError(new TypeError("Failed to fetch")), /conectar ao servidor/);
    assert.equal(describeApiError("algo", "Padrão"), "Padrão");
  });

  it("marca os campos do formulário e respeita a lista de campos conhecidos", () => {
    const marked: string[] = [];
    const setError = ((name: string) => marked.push(name)) as never;
    assert.equal(applyApiFieldErrors(validation, setError), 2);
    assert.deepEqual(marked, ["address.zipCode", "tradeName"]);
    marked.length = 0;
    assert.equal(applyApiFieldErrors(validation, setError, ["tradeName"]), 1);
    assert.deepEqual(marked, ["tradeName"]);
  });

  it("envio do formulário não deixa exceção escapar e marca o campo", async () => {
    const marked: string[] = [];
    const submit = submitWithApiErrors(async () => {
      throw validation;
    }, ((name: string) => marked.push(name)) as never);
    await assert.doesNotReject(submit({}));
    assert.deepEqual(marked, ["address.zipCode", "tradeName"]);
  });
});
