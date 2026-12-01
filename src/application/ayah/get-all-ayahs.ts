import { AyahRepository } from "@irtaki/persistence";

export async function getAllAyahs(mushafId?: number) {
  const repository = new AyahRepository();

  return repository.findAllForSearch(mushafId);
}
