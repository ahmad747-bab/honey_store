<?php

namespace App\Http\Controllers\MobileApp;

use App\Http\Controllers\Controller;
use App\Services\MobileApp\AppHive;
use App\Services\MobileApp\AppId;
use App\Services\MobileApp\AppJars;
use App\Services\MobileApp\AppRoyal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** ميزات خاصة بالتطبيق: خليتي، خزانتي، والعرض الملكي بهزّ الموبايل */
class PerksController extends Controller
{
    public function hive(Request $request, AppHive $hive): JsonResponse
    {
        return response()->json($hive->status($request->user()));
    }

    public function royal(AppRoyal $royal): JsonResponse
    {
        return response()->json($royal->status(auth('sanctum')->user()));
    }

    public function reveal(AppRoyal $royal): JsonResponse
    {
        return response()->json($royal->reveal(auth('sanctum')->user()));
    }

    public function jars(Request $request, AppJars $jars): JsonResponse
    {
        return response()->json($jars->list($request->user()));
    }

    public function addJar(Request $request, AppJars $jars): JsonResponse
    {
        $data = $request->validate(['productId' => ['required', 'string'], 'spoonsPerDay' => ['sometimes', 'integer', 'between:1,12']]);

        return response()->json($jars->add($request->user(), AppId::decode($data['productId']), $data['spoonsPerDay'] ?? 2), 201);
    }

    public function updateJar(Request $request, AppJars $jars, string $jarId): JsonResponse
    {
        $data = $request->validate(['spoonsPerDay' => ['sometimes', 'integer', 'between:1,12'], 'finished' => ['sometimes', 'boolean']]);

        return response()->json($jars->update($request->user(), AppId::decode($jarId), $data));
    }

    public function removeJar(Request $request, AppJars $jars, string $jarId): JsonResponse
    {
        return response()->json($jars->remove($request->user(), AppId::decode($jarId)));
    }
}
