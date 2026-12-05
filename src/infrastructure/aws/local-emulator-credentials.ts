/**
 * Valor inerte exigido pelo SDK ao falar com emuladores locais (LocalStack, DynamoDB Local), que
 * ignoram a assinatura. Só é usado quando há `endpoint` customizado; nunca existe em produção, onde a
 * API usa o role da instância (e, para o S3 de outra conta, `AWS_S3_ROLE_ARN`). Não é segredo.
 */
export const LOCAL_EMULATOR_CREDENTIALS = {
  accessKeyId: "local-emulator",
  secretAccessKey: "local-emulator",
} as const;
