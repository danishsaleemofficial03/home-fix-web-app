import { HttpError } from '../errors.js';
import { createService, listServices, seedDefaultServices } from '../models/serviceModel.js';

export async function getServices(_req, res) {
  res.json(await listServices());
}

export async function addService(req, res) {
  const { name, category, description, icon, price } = req.body;
  if (typeof name !== 'string' || !name.trim()
    || typeof category !== 'string' || !category.trim()
    || typeof description !== 'string' || !description.trim()
    || typeof icon !== 'string' || !icon.trim()
    || !Number.isFinite(price) || price < 0) {
    throw new HttpError(400, 'Enter a valid name, category, description, icon, and non-negative price.');
  }
  const service = await createService({
    name: name.trim(),
    category: category.trim(),
    description: description.trim(),
    icon: icon.trim(),
    price,
  });
  res.status(201).json(service);
}

export async function seedServices(_req, res) {
  const count = await seedDefaultServices();
  res.json({ count });
}
