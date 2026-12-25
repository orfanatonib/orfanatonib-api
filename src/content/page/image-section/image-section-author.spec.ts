/* eslint-disable @typescript-eslint/require-await -- dublê assíncrono de teste */
import { NotFoundException } from "@nestjs/common";
import { GetImageSectionService } from "./services/get-image-section.service";
import { toSectionAuthorDto } from "./utils";
import { ImageSectionResponseDto } from "./dto/image-section-response.dto";

describe("autoria da seção", () => {
  it("toSectionAuthorDto: nome completo de quem publicou (como no Clubinho); sem autor → null", () => {
    expect(toSectionAuthorDto({ name: "  João   da Silva " })).toEqual({
      displayName: "João da Silva",
    });
    expect(toSectionAuthorDto(null)).toBeNull();
    expect(toSectionAuthorDto(undefined)).toBeNull();
  });

  it("DTO de moderação carrega authorId e nome, nunca e-mail/telefone", () => {
    const dto = ImageSectionResponseDto.fromEntity(
      {
        id: "s",
        caption: "c",
        description: "d",
        public: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        author: {
          id: "u1",
          name: "Ana Paula",
          email: "a@b.c",
          phone: "11987654321",
        },
      } as never,
      [],
    );
    expect(dto.authorId).toBe("u1");
    expect(dto.author).toEqual({ displayName: "Ana Paula" });
    // Valores completos (não "119" solto, que casava com os milissegundos do
    // timestamp ISO e tornava o teste flaky) + ausência das chaves sensíveis.
    const serialized = JSON.stringify(dto);
    expect(serialized).not.toContain("a@b.c");
    expect(serialized).not.toContain("11987654321");
    expect(serialized).not.toMatch(/"email"|"phone"/);
  });

  it("seção antiga (sem autor): authorId e author nulos", () => {
    const dto = ImageSectionResponseDto.fromEntity(
      { id: "s", caption: "c", description: "d", public: true } as never,
      [],
    );
    expect(dto.authorId).toBeNull();
    expect(dto.author).toBeNull();
  });

  describe("assertFeedSectionVisible", () => {
    const make = (section: object | null) =>
      new GetImageSectionService(
        { findPublishedById: jest.fn(async () => section) } as never,
        {} as never,
      );

    it("inexistente ou sem galeria (fila de moderação): 404", async () => {
      await expect(
        make(null).assertFeedSectionVisible("s", true),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("visitante: só seção e galeria públicas", async () => {
      const privateSection = { public: false, page: { public: true } };
      const privatePage = { public: true, page: { public: false } };
      const open = { public: true, page: { public: true } };
      await expect(
        make(privateSection).assertFeedSectionVisible("s", false),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        make(privatePage).assertFeedSectionVisible("s", false),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        make(open).assertFeedSectionVisible("s", false),
      ).resolves.toBeUndefined();
    });

    it("com sessão: vê as privadas também", async () => {
      await expect(
        make({
          public: false,
          page: { public: false },
        }).assertFeedSectionVisible("s", true),
      ).resolves.toBeUndefined();
    });
  });
});
