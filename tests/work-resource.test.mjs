/** 项目资源仅在构建时解析。直接测试网址、可选名称和检索提示的组合。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { describeWorkResource } from '../src/lib/work-resource.ts';

const copy = { searchHint: '在 {label} 搜索“{query}”', externalLink: '外部资源' };

test('网址决定图标与默认名称，自定义名称不会改变网址或来源', () => {
  for (const [host, label] of [
    ['github.com', 'GitHub'], ['huggingface.co', 'Hugging Face'], ['arxiv.org', 'arXiv'],
    ['kaggle.com', 'Kaggle'], ['example.org', 'example.org'], ['github.com.example.org', 'github.com.example.org'],
  ]) {
    const url = `https://www.${host}/demo?q=data#readme`;
    assert.deepEqual(describeWorkResource({ url }, copy), { label, url, host, hint: undefined });
    assert.deepEqual(describeWorkResource({ url, label: '代码' }, copy), { label: '代码', url, host, hint: undefined });
  }
});

test('仅对已识别的检索页补充本地化提示，保留作者名称和特殊字符', () => {
  for (const target of [
    'github.com/search?q=', 'huggingface.co/datasets?search=', 'arxiv.org/search/?query=', 'www.kaggle.com/datasets?search=',
  ]) {
    const url = `https://${target}A+B%26C`;
    const resource = describeWorkResource({ url, label: '示例 $&' }, copy);
    assert.equal(resource.hint, '在 示例 $& 搜索“A B&C”');
  }
  assert.equal(describeWorkResource({ url: 'https://example.org/search?q=data' }, copy).hint, undefined);
});
