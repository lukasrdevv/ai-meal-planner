import {
  MealsResponseSchema,
  MeResponseSchema,
  SaveMealResponseSchema,
  SuggestResponseSchema,
} from '@ai-meal-planner/shared';
import { getApiUrl } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';

async function proxy(request: Request, path: string[]) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const joined = path.join('/');
  const target = new URL(joined, `${getApiUrl()}/`);
  const incoming = new URL(request.url);
  target.search = incoming.search;

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }
  headers.set('Authorization', `Bearer ${session.access_token}`);

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: 'manual',
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = await request.arrayBuffer();
  }

  const upstream = await fetch(target, init);
  const body = await upstream.arrayBuffer();

  if (upstream.ok && (joined === 'me' || joined === 'suggest' || joined === 'meals')) {
    try {
      const json: unknown = JSON.parse(new TextDecoder().decode(body));
      if (joined === 'me') {
        MeResponseSchema.parse(json);
      } else if (joined === 'suggest') {
        SuggestResponseSchema.parse(json);
      } else if (request.method === 'GET') {
        MealsResponseSchema.parse(json);
      } else {
        SaveMealResponseSchema.parse(json);
      }
    } catch {
      return Response.json(
        { error: `Invalid /${joined} response from API` },
        { status: 502 },
      );
    }
  }

  return new Response(body, {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') ?? 'application/json',
    },
  });
}

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function POST(request: Request, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PUT(request: Request, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PATCH(request: Request, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function DELETE(request: Request, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path);
}
