import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager, Repository } from "typeorm";
import { AddressEntity } from "../entities/address.entity/address.entity";

@Injectable()
export class AddressesRepository extends Repository<AddressEntity> {
  constructor(private readonly dataSource: DataSource) {
    super(AddressEntity, dataSource.createEntityManager());
  }

  createAddress(partial: Partial<AddressEntity>) {
    return this.create(partial);
  }

  mergeAddress(target: AddressEntity, partial: Partial<AddressEntity>) {
    return this.merge(target, partial);
  }

  saveAddress(entity: AddressEntity, manager?: EntityManager) {
    if (manager) return manager.save(AddressEntity, entity);
    return this.save(entity);
  }

  findById(id: string, manager?: EntityManager) {
    if (manager) return manager.findOne(AddressEntity, { where: { id } });
    return this.findOne({ where: { id } });
  }
}
