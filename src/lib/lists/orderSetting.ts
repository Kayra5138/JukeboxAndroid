import { SETTINGS } from '../db/index';
import { choiceSetting } from '../ui/choiceSetting';
import { LIST_ORDERS, type ListOrder } from './order.ts';

/** The order the Lists tab puts the lists people made in, kept between visits: see `order.ts`. */
export const listsOrder = choiceSetting<ListOrder>(SETTINGS.listsOrder, LIST_ORDERS, 'played');
