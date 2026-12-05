import { fromTemporaryCredentials } from "@aws-sdk/credential-providers";

import { resolveS3Credentials } from "./aws-s3.service";

jest.mock("@aws-sdk/credential-providers", () => ({
  fromTemporaryCredentials: jest.fn(() => "provider-do-role"),
}));

const base = { region: "us-east-1" };
const ROLE = "arn:aws:iam::605806586318:role/orfanato-api-storage";

describe("resolveS3Credentials", () => {
  beforeEach(() => jest.clearAllMocks());

  it("assume o role quando AWS_S3_ROLE_ARN existe", () => {
    expect(resolveS3Credentials({ ...base, roleArn: ROLE })).toBe(
      "provider-do-role",
    );
    expect(fromTemporaryCredentials).toHaveBeenCalledWith({
      params: {
        RoleArn: ROLE,
        RoleSessionName: "orfanato-api-s3",
        DurationSeconds: 3600,
      },
      clientConfig: { region: "us-east-1" },
    });
  });

  it("sem role e sem endpoint usa a cadeia padrão (role da instância), nunca um valor fixo", () => {
    expect(resolveS3Credentials(base)).toBeUndefined();
    expect(resolveS3Credentials({ ...base, roleArn: "  " })).toBeUndefined();
  });

  it("com endpoint de emulador (LocalStack) usa o valor inerte local", () => {
    expect(
      resolveS3Credentials({ ...base, endpoint: "http://localhost:4566" }),
    ).toEqual({
      accessKeyId: "local-emulator",
      secretAccessKey: "local-emulator",
    });
  });
});
