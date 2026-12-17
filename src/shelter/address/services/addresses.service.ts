import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { AddressEntity } from "../entities/address.entity/address.entity";
import { CreateAddressService } from "./create-address.service";
import { GetAddressService } from "./get-address.service";
import { UpdateAddressService } from "./update-address.service";

@Injectable()
export class AddressesService {
  constructor(
    private readonly createAddressService: CreateAddressService,
    private readonly getAddressService: GetAddressService,
    private readonly updateAddressService: UpdateAddressService,
  ) {}

  create(partial: Partial<AddressEntity>): AddressEntity {
    return this.createAddressService.create(partial);
  }

  merge(target: AddressEntity, partial: Partial<AddressEntity>): AddressEntity {
    return this.updateAddressService.merge(target, partial);
  }

  async save(
    entity: AddressEntity,
    em?: EntityManager,
  ): Promise<AddressEntity> {
    return this.createAddressService.save(entity, em);
  }

  async findById(
    id: string,
    em?: EntityManager,
  ): Promise<AddressEntity | null> {
    return this.getAddressService.findById(id, em);
  }

  async update(
    id: string,
    partial: Partial<AddressEntity>,
  ): Promise<AddressEntity> {
    return this.updateAddressService.update(id, partial);
  }
}
