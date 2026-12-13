// Учебные данные из лабораторной работы №2 (раздел 2.3), без базы данных.
// Время подачи хранится в формате ЧЧ.ММ.СС (как в задании варианта 13).

const dishCategories = [
  { code: 'HOT_DISHES', title: 'Горячие блюда', sortOrder: 1 },
  { code: 'SOUPS', title: 'Супы', sortOrder: 2 },
  { code: 'SALADS', title: 'Салаты', sortOrder: 3 },
  { code: 'DESSERTS', title: 'Десерты', sortOrder: 4 },
  { code: 'DRINKS', title: 'Напитки', sortOrder: 5 },
];

const dishes = [
  { id: '44444444-4444-4444-8444-444444444401', categoryCode: 'SOUPS', name: 'Борщ домашний', price: 12.5, weightGrams: 350, isAvailable: true },
  { id: '44444444-4444-4444-8444-444444444402', categoryCode: 'HOT_DISHES', name: 'Стейк из лосося', price: 28.0, weightGrams: 240, isAvailable: true },
  { id: '44444444-4444-4444-8444-444444444403', categoryCode: 'SALADS', name: 'Салат Цезарь', price: 16.5, weightGrams: 220, isAvailable: true },
  { id: '44444444-4444-4444-8444-444444444404', categoryCode: 'DRINKS', name: 'Капучино', price: 6.5, weightGrams: 250, isAvailable: true },
  { id: '44444444-4444-4444-8444-444444444405', categoryCode: 'DESSERTS', name: 'Чизкейк', price: 11.0, weightGrams: 150, isAvailable: false },
];

const orders = [
  { id: '55555555-5555-4555-8555-555555555501', orderNumber: 'ORD-1001', tableNumber: 4, statusCode: 'COOKING', plannedServeTime: '18.45.00' },
  { id: '55555555-5555-4555-8555-555555555502', orderNumber: 'ORD-1002', tableNumber: 7, statusCode: 'SERVED', plannedServeTime: '17.30.00' },
  { id: '55555555-5555-4555-8555-555555555503', orderNumber: 'ORD-1003', tableNumber: 2, statusCode: 'NEW', plannedServeTime: '19.00.00' },
];

module.exports = { dishCategories, dishes, orders };
