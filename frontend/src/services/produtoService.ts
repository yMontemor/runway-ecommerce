import type { Product, ProdutoVariacaoDto, ValidacaoEstoqueResponse } from '../types';
import { products as mockProducts } from '../data/products';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5035';

export interface ProdutoBackendDto {
  id: number;
  codigo: string;
  nome: string;
  marca: string;
  categoria: string;
  preco: number;
  descricao: string;
  imagemUrl: string;
  ativo: boolean;
  pesoGramas?: number | null;
  dropMm?: number | null;
  cor?: string | null;
  tecnologias?: string[];
  categoriasSecundarias?: string[];
  variacoes: ProdutoVariacaoDto[];
}

export function mapBackendToProduct(p: ProdutoBackendDto): Product {
  const mockMatch = mockProducts.find(
    m => m.id === p.codigo || m.name.toLowerCase() === p.nome.toLowerCase()
  );

  const activeVariacoes = p.variacoes ? p.variacoes.filter(v => v.ativo) : [];
  const sizes = activeVariacoes.map(v => v.tamanho).sort((a, b) => a - b);

  const apiCategories = [
    p.categoria,
    ...(p.categoriasSecundarias ?? [])
  ].filter((c, idx, arr) => Boolean(c) && arr.indexOf(c) === idx);

  const formatDrop = (dropMm?: number | null): string | null => {
    if (dropMm === null || dropMm === undefined) return null;
    const num = Number(dropMm);
    return Number.isInteger(num) ? `${num}mm` : `${num}mm`;
  };

  return {
    id: p.codigo,
    name: p.nome,
    brand: p.marca,
    category: p.categoria,
    categories: apiCategories.length > 0 ? apiCategories : (mockMatch?.categories || [p.categoria]),
    price: Number(p.preco),
    description: p.descricao,
    image: p.imagemUrl || mockMatch?.image || '',
    sizes: sizes,
    variacoes: activeVariacoes,
    weight: p.pesoGramas != null ? `${p.pesoGramas}g` : (mockMatch?.weight || '250g'),
    drop: formatDrop(p.dropMm) ?? mockMatch?.drop ?? '8mm',
    color: p.cor || mockMatch?.color || 'Padrão',
    technologies: p.tecnologias && p.tecnologias.length > 0 ? p.tecnologias : (mockMatch?.technologies || [])
  };
}

export const produtoService = {
  async listar(): Promise<Product[]> {
    const response = await fetch(`${API_BASE_URL}/api/produtos`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Erro ao buscar produtos da API: ${response.status}`);
    }

    const data: ProdutoBackendDto[] = await response.json();
    return data.map(mapBackendToProduct);
  },

  async obterPorIdOuCodigo(idOuCodigo: string): Promise<Product | null> {
    const response = await fetch(`${API_BASE_URL}/api/produtos/${idOuCodigo}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`Erro ao buscar produto: ${response.status}`);
    }

    const data: ProdutoBackendDto = await response.json();
    return mapBackendToProduct(data);
  },

  async validarEstoque(
    itens: { produtoVariacaoId: number; quantidade: number }[],
    codigoCliente?: string
  ): Promise<ValidacaoEstoqueResponse> {
    const response = await fetch(`${API_BASE_URL}/api/produtos/validar-estoque`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ codigoCliente, itens })
    });

    if (!response.ok) {
      throw new Error(`Erro ao validar estoque: ${response.status}`);
    }

    return await response.json();
  }
};
