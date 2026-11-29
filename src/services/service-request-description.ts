export function normalizeServiceDescription(value: string) {
  return value.trim().replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')
}

export function serviceDescriptionError(description: string) {
  if (description.length < 10 || description.length > 1000) {
    return 'Descreva o serviço em 10 a 1.000 caracteres.'
  }
  if (
    /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/i.test(description) ||
    /(?:https?:\/\/|www\.)\S+/i.test(description) ||
    /(?:\d[\s().+-]*){10,}/.test(description) ||
    /\b\d{5}-?\d{3}\b/.test(description)
  ) {
    return 'Não inclua telefone, e-mail, link ou CEP na descrição. Use os campos protegidos da solicitação.'
  }
}
