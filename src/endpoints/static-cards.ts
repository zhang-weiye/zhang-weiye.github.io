/** 仅静态构建枚举路径。开发服务实时查表，同名换图后不沿用旧的静态路径缓存。 */
import { shareCards } from '../lib/sharing';
export { GET } from './share-card';

export async function getStaticPaths() {
  return [...(await shareCards()).keys()].map(id => ({ params: { id } }));
}
