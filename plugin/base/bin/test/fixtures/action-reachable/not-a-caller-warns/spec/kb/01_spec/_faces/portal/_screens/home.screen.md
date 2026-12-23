---
id: portal.home
module: shop
screen: home
lifecycle: accepted
---

# home

## Bindings

### Data

| Key | Action | Notes |
|---|---|---|
| `rows` | [shop::order::kept](../../../_modules/shop/_domain/order/order.kept.action.md) | drawn by [orders](../../../_design-system/components/orders.component.md), see [shop](../../../_modules/shop/shop.module.md), replaces [shop::order::by_note](../../../_modules/shop/_domain/order/order.by_note.action.md) |
