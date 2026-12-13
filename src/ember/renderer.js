import {localSurvivorRange,friendlyCoverRuns} from './survivor-cover.js';
import * as THREE from 'three';
import {CameraRig,V3,M4} from './camera-rig.js';
import {R277_SUN,R277_MATERIAL} from './tiled-light.js';
import {tiledSoftwareView} from './tiled-software-view.js';
import {GROUND_HEIGHT_BAND,GROUND_UP,groundSurfaceName,groundTexel,groundTriangle} from './ground-material.js';

/* Renderer adapter v6.0:
   1. 16-slot 256x16 RGBA8 Texture Atlas extracted from caizhi.zip with 1:1 mapping for all 25 GLB material groups.
   2. Screen-space derivative normal/bump mapping (dFdx/dFdy) + Blinn-Phong specular highlights.
   3. 360-degree Line-of-Sight Vision Cone + True Wall-Occlusion Raycast Shadow-Casting (uWalls[8]).
   4. Synced across OfflineRenderer (WebGL2), ThreeRenderer, and SoftwareRenderer. */
const CAIZHI_ATLAS_B64 = "gICAbaqpqf9/f35pdHRzQXR0c0F7e31dbm5tLnl5eVSIiYiLgoKCc3h3d051dHVFdnZ3S5GRkKdhYWAAenp7V3R0dF+HiYeunJ2e/5ydnv+cnZ7/h4mHrnR0dF9eW10AXltdAF5bXQCSkpPVnJ2e/4CAf41eW10Ah4mHroeJh66Ih4idWVtfOqqppuiIh4idiIeInUFAPACqqaboiIeInYiHiJ1BQDwAiIeInaqppuhZW186qqmm6IiHiJ1vb2xmkZGR/5GRkf+RkZH/kZGR/4GBgZZ2dnZOdnZ2ToGBgZZ2dnZOampqAHZ2dk52dnZOgYGBloGBgZaBgYGWgYGBlm5tbUZhYWEmpqam2KampthSUlIAYWFhJmFhYSampqbYtbW1/6amptiIh4iJYWFhJoiHiIm1tbX/pqam2IiHiImwsK//j4+NpI+PjaRzcG5Vc3BuVbCwr/+Pj42kj4+NpHNwblVzcG5VVFFOAHNwblVzcG5VsLCv/3NwblWwsK//loB2jJaAdoyDcGdbdZCeiKeIfK+niHyvp4h8r5aAdoyWgHaMloB2jINwZ1uJr8DWp4h8r5aAdoyWgHaMloB2jJGPkb6joKP/o6Cj/6Ogo/+joKP/o6Cj/6Ogo/+joKP/o6Cj/6Ogo/+joKP/o6Cj/5GPkb6Rj5G+kY+Rvl5dXgB6encAg4SHyIOEh8iDhIfIg4SHyHp6dwCDhIfIg4GCpIOBgqSDgYKkenp3AIF/f3iBf394g4SHyIOEh8h6encAb21tV29tbVdvbW1Xb21tV1NSUjtvbW1Xb21tV29tbVdTUlI7U1JSO1NSUjtvbW1XU1JSO1NSUjtvbW1Xb21tV5WLh/+Vi4f/lYuH/5WLh/+Vi4f/lYuH/5WLh/+Vi4f/lYuH/5WLh/+Vi4f/lYuH/5WLh/+Vi4f/lYuH/3h7fo+UntL/lJ7S/5Se0v+UntL/lJ7S/4+WvN6UntL/j5a83o+WvN6Plrzej5a83o+WvN6Plrzej5a83o+WvN6LjZ24eoGDbVpsZRfJoKf/nZCWsXqBg21abGUXWmxlF1RlXQCdkJaxyaCn/1psZRd6gYNtVGVdAMmgp/+dkJaxnZCWsZ6pnMSFl46SnqmcxJ6pnMSeqZzEnqmcxIWXjpKeqZzE5cOF/8y4ftyFl46SeYyIdYWXjpJ5jIh1hZeOknmMiHV/fVF+f31Rfn99UX5/fVF+gXRIaYF0SGl/fVF+f31Rfn99UX6BdEhpgXRIaYF0SGmBdEhpf31Rfn99UX5tXGcUkZCa44qLis2RkJrjmZmf/5mZn/+ZmZ//mZmf/5mZn/+RkJrjmZmf/5mZn/+ZmZ//mZmf/5mZn/+RkJrjdnFpeYGBgHB5eXlUi4qKkoKDgnaFhIR8bm5vLoWEhHxwcHE1bm5tLpKSkq2PkJCkf39+aaqpqf95eXlUdXR1RXh4eVBeW10AZWNkHnR0dF+HiYeunJ2e/4eJh650dHRfXltdAF5bXQCHiYeuh4mHrpydnv+HiYeueHl4coeJh650dHRfiIeInVlbXzqytLj/b29sZoiHiJ1BQDwAsrS4/29vbGaIh4idQUA8AIiHiJ2qqaboWVtfOoiHiJ2Ih4idb29sZoGBgZaBgYGWdnZ2ToGBgZZ2dnZOgYGBloGBgZaBgYGWgYGBloGBgZaBgYGWampqAGpqagB2dnZOgYGBlnZ2dk5hYWEmpqam2LW1tf+Ih4iJiIeIiVJSUgC1tbX/tbW1/6amptiIh4iJiIeIiVJSUgBhYWEmiIeIiW5tbUaIh4iJc3BuVY+PjaRUUU4Ac3BuVXNwblWPj42kgLP14VRRTgBzcG5VsLCv/4+PjaRzcG5VsLCv/4+PjaRUUU4AVFFOAINwZ1uDcGdbeWhhQomvwNZpWlMWeWhhQoNwZ1uDcGdbg3BnW4NwZ1t5aGFCia/A1mlaUxaDcGdbg3BnW4NwZ1ujoKP/hIWEk5GPkb6EhYSTkY+RvpGPkb6Rj5G+kY+RvpGPkb6EhYSThIWEk4SFhJOEhYSThIWEk5GPkb5eXV4Aenp3AIOEh8iDgYKkg4GCpIOBgqR8fXo3gX9/eIF/f3iBf394gX9/eHp6dwCDhIfIg4SHyIOEh8iDhIfIenp3AG9tbVeRkZF7kZGRe6amppCmpqaQkZGRe6amppCRkZF7pqamkKamppCRkZF7pqamkJGRkXumpqaQgX9/aW9tbVeVi4f/lYuH/5WLh/+Vi4f/lYuH/5WLh/+Vi4f/lYuH/5WLh/+Vi4f/lYuH/5WLh/+Vi4f/lYuH/4aDgsd4e36Pi42duIOFlZODhZWTenuHYnp7h2J6e4dienuHYnp7h2KDhZWTg4WVk3p7h2KDhZWTg4WVk4OFlZN6e4dienuHYnqBg21UZV0AeoGDbVpsZRdabGUXyaCn/8mgp/9abGUXyaCn/52QlrGdkJaxWmxlF1RlXQB6gYNtnZCWsXqBg22Fl46ShYx+c4WXjpLMuH7chYx+c4WXjpKFjH5zdGqDNX19eVKFjH5zdGqDNXRqgzV9fXlShYx+c4WMfnNoZHgef31RfoSb9e+DnPX/g5z1/4SRpMKEkaTChJv174Sb9e+Em/XvhJGkwoSRpMKEhICehISAnoSb9e+Em/XvbVxnFJGQmuORkJrjiouKzYqLis12cWl5fYF9pYqLis2RkJrjkZCa45GQmuOKi4rNiouKzZGQmuORkJrjfYF9pX2BfaWNjY6benp7V2xtaydycnM7dnZ3S3V1dUd8fH1gfHx9YICAgG2JioqPkpGSq5WWlrl1dHVFZ2dnFW5uby6enp3WZWNkHl5bXQBlY2Qeh4mHrpKSk9WHiYeuh4mHrnR0dF+HiYeunJ2e/31+fIR0dHRfdHR0X2VjZB5eW10Aenl4c4iHiJ1BQDwAb29sZm9vbGaIh4idQUA8ALK0uP9vb2xmiIeInVlbXzqIh4idWVtfOllbXzqIh4idiIeInW9vbGaBgYGWdnZ2TmpqagBqamoAdnZ2TnZ2dk52dnZOampqAHZ2dk52dnZOdnZ2ToGBgZaBgYGWgYGBloGBgZaBgYGWYWFhJqamptiIh4iJpqam2G5tbUZhYWEmpqam2IiHiImIh4iJpqam2G5tbUZhYWEmUlJSAGFhYSaIh4iJbm1tRrCwr/9zcG5Vc3BuVVRRTgCwsK//c3BuVXNwblVzcG5VsLCv/3NwblVzcG5Vc3BuVVRRTgBUUU4AsLCv/3NwblVpWlMWYVJLAGFSSwCPwtn/YVJLAGFSSwB5aGFCeWhhQmlaUxZhUksAYVJLAImvwNZhUksAeWhhQmlaUxZpWlMWo6Cj/5GPkb6EhYSTkY+RvoSFhJOEhYSThIWEk4SFhJOEhYSThIWEk5GPkb6Rj5G+fXt9c4SFhJOEhYSTXl1eAHp6dwCDgYKkg4GCpIF/f3iBf394fH16N3x9ejd8fXo3enp3AHp6dwB6encAg4SHyIOEh8iDhIfIg4GCpHp6dwBTUlI7gX9/aaamppDKy8u1pqamkLm6uqSRkZF7pqamkLm6uqTKy8u1ubq6pMrLy7WmpqaQkZGRe6amppBvbW1XlYuH/5WLh/+Vi4f/lYuH/5WLh/+Vi4f/gH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK1YZ2oAWGdqAGxkMABsZDAAbGQwAGxkMAB1cE40dXBONGxkMABsZDAAbGQwAHVwTjR1cE40bGQwAGxkMABsZDAAbGQwAGxkMABUZV0AeoGDbVRlXQCdkJaxyaCn/52QlrF6gYNtWmxlF3qBg22dkJaxeoGDbVRlXQDJoKf/VGVdAFpsZRd6gYNtnqmcxIWMfnPMuH7chZeOkoWXjpJ9fXlShYx+c4WMfnN9fXlShYx+c319eVJwZHwkdGqDNYWMfnN9fXlSfXlxRn99UX6DnPX/hISAnoSEgJ6DiZWthJv174SRpMKEkaTChISAnn99UX6BdEhpgXRIaX99UX6DiZWthJv1721cZxSKi4rNkZCa45GQmuORkJrjiouKzZGQmuOKi4rNfYF9pX2BfaV9gX2lfYF9pYqLis2Ki4rNkZCa45GQmuN2cWl5ZmZlEnNzcz54d3dOgoOCdn59fWOFhIR8bG1rJ39+fmdubm0ucnFxOHp6e1eCg4J2e3t9XXh4eVCRkZCnbG1rJ3R0dF9lY2QeXltdAIeJh66Nj4/Ih4mHrnR0dF+HiYeunJ2e/5ydnv+cnZ7/ZWNkHl5bXQBeW10Ad3Z4aJydnv+qqaboQUA8AIiHiJ1vb2xmiIeInVlbXzqIh4idb29sZoiHiJ1vb2xmiIeInUFAPABZW186iIeInaqppuhvb2xmgYGBloGBgZaRkZH/kZGR/4GBgZaRkZH/gYGBloGBgZaRkZH/kZGR/4GBgZaBgYGWgYGBlnZ2dk52dnZOdnZ2TmFhYSZhYWEmiIeIiW5tbUZhYWEmYWFhJoiHiIlubW1GiIeIiW5tbUZhYWEmiIeIiaamptiIh4iJYWFhJlJSUgCPj42kZo/Oh7Cwr/9zcG5Vj4+NpFRRTgBzcG5VsLCv/4+PjaSPj42kc3BuVY+PjaRzcG5VsLCv/4+PjaRzcG5VdZCeiHWQnoiJr8DWj8LZ/4mvwNZ1kJ6IdZCeiHWQnoh1kJ6Iia/A1omvwNaPwtn/ia/A1nWQnoh1kJ6IdZCeiKOgo/+EhYSTfXt9c4SFhJORj5G+kY+RvoSFhJN9e31zhIWEk5GPkb6EhYSTfXt9c4SFhJN9e31zfXt9c15dXgB6encAgX9/eIF/f3iBf394gX9/eIF/f3iDgYKkenp3AHp6dwCDhIfIg4SHyIOEh8iDgYKkg4GCpIOBgqR8fXo3b21tV5GRkXu5urqkubq6pFNSUjsuLi4WLi4uFi4uLhYuLi4WLi4uFi4uLhZTUlI7ubq6pKamppCRkZF7b21tV5WLh/+Vi4f/hoOCx5WLh/+Vi4f/lYuH/4B/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtWGdqAFhnagCPlrzebGQwAHVwTjSLjZ24j5a83o+WvN6Plrzej5a83nVwTjSPlrzej5a83o+WvN51cE40bGQwAHVwTjSPlrzeyaCn/8mgp/9UZV0AWmxlF52QlrF6gYNteoGDbXqBg21abGUXeoGDbVpsZRfJoKf/nZCWsXqBg21UZV0AVGVdAJ6pnMR9fXlShYx+c4WXjpKFjH5zhYx+c3RqgzWFjH5zhYx+c4WXjpJ9fXlSdGqDNXRqgzV9fXlSfX15Un15cUZ/fVF+g5z1/4SEgJ6DiZWthJv174SRpMKEkaTCg4mVrYSEgJ5/fVF+f31Rfn99UX6DiZWtg4mVrYSRpMJtXGcUdnFpeWNfWTxjX1k8dnFpeXZxaXljX1k8UU5HAFFORwBjX1k8Y19ZPFFORwBjX1k8UU5HAFFORwBjX1k8UU5HAIyMjJhycXE4lZaWuXJxcTiVlZa3l5eXvXV1dUeVlZa3oaGh4mVmZQ9ubm8ukZGQp5SUlLRtbW0rdXV1R3p6e1eHiYeufX58hHR0dF+cnZ7/nJ2e/5KSk9WBgn+UnJ2e/4eJh650dHRfZWNkHl5bXQBlY2QedHR0X4eJh66cnZ7/qqmm6FlbXzqIh4idb29sZoiHiJ1BQDwAiIeInW9vbGaytLj/b29sZoiHiJ1vb2xmiIeInVlbXzqqqaboiIeInXZ2dk6BgYGWgYGBlnZ2dk52dnZOdnZ2ToGBgZZ2dnZOgYGBlpGRkf+RkZH/kZGR/5GRkf92dnZOgYGBloGBgZZSUlIAbm1tRmFhYSaIh4iJtbW1/6ampthhYWEmiIeIiWFhYSZhYWEmtbW1/6amptimpqbYpqam2IiHiIlhYWEmj4+NpHNwblWPj42ksLCv/1RRTgCPj42kc3BuVXNwblWPj42kVFFOAHNwblVmj86Hc3BuVY+PjaRUUU4Ac3BuVaeIfK+niHyvloB2jJaAdoyDcGdbloB2jINwZ1uJr8DWp4h8r5aAdoyWgHaMloB2jINwZ1uWgHaMg3BnW3WQnoijoKP/fXt9c25ybkh9e31zfXt9c4SFhJORj5G+hIWEk4SFhJN9e31zfXt9c4SFhJN9e31zbnJuSISFhJNeXV4Aenp3AIF/f3iDgYKkenp3AHx9ejd8fXo3fH16N3p6dwB8fXo3fH16N3x9ejd6encAenp3AIF/f3iBf394fH16N29tbVempqaQubq6pFNSUjsYGBgAGBgYABgYGAAYGBgAGBgYABgYGAAYGBgAGBgYAFNSUjumpqaQgX9/aVNSUjuVi4f/hoOCx3h7fo+Gg4LHlYuH/4B/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArVhnagBYZ2oAg4WVk3VwTjSDhZWTenuHYoOFlZN6e4dij5a83nVwTjSLjZ24i42duIOFlZODhZWTg4WVk3VwTjSDhZWTg4WVk52QlrGdkJaxeoGDbVRlXQBabGUXWmxlF3qBg216gYNtVGVdAFpsZRedkJaxnZCWsXqBg21abGUXWmxlF8mgp/+eqZzEhYx+c319eVKFl46ShYx+c319eVJ9fXlSfX15UnRqgzWFjH5zhZeOkrOjgK99fXlSdGqDNYWMfnN9eXFGgXRIaYSRpMKDiZWthJGkwoSRpMKEkaTCg4mVrYSEgJ5/fVF+f31RfoSEgJ6DiZWtg4mVrYSEgJ6EkaTCbVxnFJGQmuOZmZ//fYF9pZmZn/+ZmZ//mZmf/5mZn/99gX2lmZmf/5mZn/+ZmZ//kZCa44qLis2Ki4rNfYF9pZGQmuOFhIR8g4OEeWhoZxmPkJCkb29vMoKCgnOBgYBwhoaGgnV0dUWBgYBwdXV1R3JxcThoaGcZdXV1R3t7e1qAgIBth4mHroeJh656e3h5dHR0X4eJh659fnyEdHR0X4eJh66HiYeuZWNkHl5bXQBlY2Qeh4mHrnR0dF+cnZ7/h4mHrqqppuiIh4idWVtfOoiHiJ2qqaboWVtfOoiHiJ1ZW186srS4/29vbGaqqaboWVtfOoiHiJ1ZW186qqmm6IiHiJ2BgYGWkZGR/4GBgZaBgYGWgYGBloGBgZaBgYGWgYGBloGBgZZ2dnZOdnZ2TmpqagB2dnZOampqAHZ2dk6RkZH/tbW1/25tbUampqbYtbW1/4iHiImIh4iJbm1tRmFhYSZSUlIAiIeIiYiHiIm1tbX/pqam2IiHiIlubW1GiIeIiXNwblVUUU4Aj4+NpI+PjaRzcG5Vj4+NpFRRTgBUUU4AVFFOAHNwblVzcG5VVFFOAHNwblVzcG5Vc3BuVbCwr/9pWlMWg3BnW4NwZ1uDcGdbg3BnW3loYUJpWlMWia/A1mlaUxZ5aGFCeWhhQnloYUJ5aGFCeWhhQmlaUxaJr8DWkY+Rvn17fXNucm5IhIWEk4SFhJN9e31zfXt9c317fXN9e31zhIWEk5GPkb59e31zbnJuSISFhJN9e31zXl1eAHp6dwCDgYKkg4GCpHx9ejeFhov/hYaL/4OEh8iDhIfIg4SHyIOBgqSBf394gX9/eHp6dwCBf394gX9/eHp6dwBTUlI7pqamkJGRkXsYGBgAGBgYABgYGAAuLi4WLi4uFi4uLhYuLi4WGBgYABgYGAAYGBgAysvLtYF/f2lTUlI7lYuH/5WLh/94e36PeHt+j4B/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK1jcndGY3J3RoOFlZOPlrzedXBONHVwTjSLjZ24i42duHVwTjRsZDAAi42duIOFlZOLjZ24g4WVk4uNnbhsZDAAj5a83oOFlZOdkJaxeoGDbXqBg21abGUXnZCWsXqBg21UZV0AVGVdAFpsZRd6gYNteoGDbVpsZRfJoKf/yaCn/52QlrFabGUXnqmcxLOjgK+FjH5zhYx+c4WMfnOFjH5zfX15Un19eVJ0aoM1fX15UrOjgK+FjH5zhYx+c3RqgzV9fXlSaGR4HoF0SGmEkaTChJGkwoSRpMKEkaTCg4mVrYSEgJ5/fVF+f31RfoSEgJ6EkaTChJGkwoSEgJ5/fVF+gXRIaWlXUQCKi4rNkZCa45GQmuOKi4rNfYF9pYqLis19gX2ldnFpeX2BfaWKi4rNiouKzZGQmuORkJrjkZCa45GQmuOKi4rNbW1tK4eHhoWPj5CifHx9YH9+fmdycXE4eHd3Tm5ubS5ycnM7dXR1RZydndOVlZa3fn19Y5GRkKeCg4J2e3t9XYeJh66HiYeuh4mHrn1+fISSkpPVh4mHroeJh66cnZ7/h4mHrl5bXQBlY2QedHR0X5ydnv+HiYeunJ2e/31+fIRvb2xmiIeInVlbXzqIh4idqqmm6G9vbGZvb2xmiIeInaqppuiIh4idqqmm6IiHiJ2Ih4idWVtfOqqppuiIh4iddnZ2ToGBgZaBgYGWkZGR/5GRkf+RkZH/dnZ2TpGRkf+RkZH/dnZ2TnZ2dk52dnZOgYGBloGBgZaBgYGWgYGBlqamptiIh4iJYWFhJoiHiImmpqbYiIeIiYiHiIlubW1GYWFhJmFhYSZubW1Gpqam2IiHiIlubW1GYWFhJrW1tf+wsK//c3BuVXNwblVzcG5VgLP14XNwblVzcG5VsLCv/7Cwr/9zcG5VsLCv/7Cwr/9zcG5Vj4+NpHNwblWPj42kaVpTFnloYUKDcGdbaVpTFmlaUxZpWlMWYVJLAI/C2f9hUksAYVJLAGlaUxZ5aGFCeWhhQmlaUxZhUksAia/A1m5ybkhucm5IbnJuSG5ybkhucm5IbnJuSG5ybkhucm5IbnJuSG5ybkhucm5IbnJuSG5ybkhucm5IbnJuSF5dXgB6encAfH16N3x9ejd6encAg4SHyIOEh8h8fXo3fH16N3p6dwB6encAgX9/eIF/f3h6encAenp3AHp6dwB6encAb21tV6amppCRkZF7GBgYABgYGABTUlI7U1JSO1NSUjtTUlI7U1JSO1NSUjsYGBgAGBgYAMrLy7WBf39pb21tV5WLh/+Vi4f/gH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtWGdqAFhnagCDhZWTg4WVk4OFlZN1cE40dXBONGxkMABsZDAAbGQwAHVwTjSDhZWTg4WVk3p7h2J1cE40bGQwAGxkMACDhZWTVGVdAHqBg21abGUXnZCWsXqBg21UZV0AWmxlF52QlrGdkJaxWmxlF1RlXQCdkJaxyaCn/52QlrFabGUXVGVdAJ6pnMSFjH5zs6OAr4WMfnN9fXlShYx+c319eVKFjH5zfX15UnBkfCR0aoM1fX15UoWMfnN9fXlSdGqDNX15cUZ/fVF+hJv174SRpMKEkaTCg4mVrYOJla2DiZWthISAnoSEgJ6EkaTChJGkwoSEgJ5/fVF+gXRIaYF0SGlpV1EAfYF9pX2BfaWKi4rNkZCa44qLis2Ki4rNiouKzXZxaXmRkJrjkZCa45GQmuOKi4rNiouKzX2BfaV9gX2lfYF9pXt7fV11dHVFiIiIiXh4eVB8fH1ga2xrJI6Ojp5ycnM7goOCdpWWlrl1dHVFb29vMnt7fV2LioqSbm5tLpKSkq2HiYeuh4mHrnR0dF+HiYeunJ2e/5KSk9WSkpPVnJ2e/5ydnv90dHRffX58hIeJh66cnZ7/nJ2e/5ydnv90dHRfb29sZoiHiJ1BQDwAiIeInaqppuiIh4idb29sZqqppuiIh4idiIeInaqppuhvb2xmiIeInW9vbGaqqaboiIeInXZ2dk52dnZOampqAGpqagB2dnZOampqAHZ2dk52dnZOgYGBloGBgZZ2dnZOdnZ2TnZ2dk6BgYGWgYGBloGBgZaIh4iJiIeIiW5tbUZubW1GiIeIiYiHiIlubW1GYWFhJoiHiIm1tbX/pqam2GFhYSZubW1GiIeIiWFhYSaIh4iJc3BuVXNwblWwsK//sLCv/4+PjaSPj42kc3BuVXNwblWPj42kVFFOAI+PjaSPj42kc3BuVXNwblWPj42kj4+NpImvwNZ1kJ6IdZCeiHWQnoh1kJ6Iia/A1omvwNaPwtn/ia/A1omvwNZ1kJ6IdZCeiHWQnoh1kJ6Iia/A1o/C2f9naGclZ2hnJV5dXgBeXV4AZ2hnJWdoZyVeXV4AXl1eAF5dXgBnaGclZ2hnJWdoZyVnaGclZ2hnJWdoZyVnaGclhYaL/4WGi/+DhIfIg4SHyIOEh8iDhIfIfH16N4OEh8iDhIfIenp3AIOBgqSDgYKkg4GCpIOEh8iDhIfIhYaL/1NSUjumpqaQysvLterr69Xq6+vV9fX14fX19eH19fXh9fX14fX19eH19fXh6uvr1err69XKy8u1pqamkFNSUjuVi4f/lYuH/4B/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArWNyd0ZjcndGg4WVk4OFlZODhZWTj5a83mxkMACLjZ24j5a83o+WvN51cE40enuHYnVwTjSLjZ24j5a83o+WvN51cE40bGQwAHqBg21UZV0AVGVdAFpsZRdabGUXWmxlF52QlrHJoKf/yaCn/52QlrFUZV0AeoGDbZ2QlrFabGUXeoGDbcmgp/+eqZzEfX15UoWMfnN9fXlSdGqDNX19eVJ9fXlSfX15UrOjgK99fXlScGR8JHRqgzV0aoM1fX15UnBkfCR9eXFGf31RfoSb9e+EkaTCg4mVrYOJla2DiZWthISAnoSEgJ6DiZWtg4mVrYSEgJ5/fVF+f31RfoF0SGl/fVF+aVdRAFFORwBRTkcAY19ZPGNfWTx2cWl5Y19ZPFFORwBRTkcAUU5HAFFORwBjX1k8Y19ZPGNfWTx2cWl5Y19ZPFFORwCRkZCnhoaGgp6endaTk5SxlZWWt29vbzKVlpa5h4eGhZubm82Tk5SxcHBxNX9+fmdzc3M+f39+aYiJiIttbW0rh4mHrnR0dF96e3h5h4mHrpydnv+HiYeuh4mHroeJh650dHRfdHR0X4eJh66cnZ7/nJ2e/5ydnv+cnZ7/h4mHroiHiJ1ZW186QUA8ALK0uP+Ih4idiIeInW9vbGaqqaboiIeInW9vbGaqqabob29sZqqppuhvb2xmqqmm6IiHiJ2RkZH/kZGR/5GRkf+BgYGWkZGR/4GBgZaBgYGWkZGR/5GRkf+RkZH/gYGBloGBgZaBgYGWgYGBloGBgZZ2dnZObm1tRmFhYSa1tbX/pqam2G5tbUZubW1GYWFhJoiHiIm1tbX/iIeIiYiHiImIh4iJYWFhJmFhYSZSUlIAbm1tRo+PjaRzcG5Vc3BuVY+PjaRzcG5Vj4+NpHNwblVUUU4Ac3BuVY+PjaSPj42kc3BuVXNwblVzcG5VVFFOAHNwblWWgHaMloB2jINwZ1uJr8DWp4h8r6eIfK+niHyvloB2jINwZ1uWgHaMg3BnW4mvwNaniHyvp4h8r5aAdoyWgHaMo6Cj/6Ogo/+joKP/o6Cj/6Ogo/+joKP/kY+Rvl5dXgCRj5G+o6Cj/6Ogo/+joKP/o6Cj/6Ogo/+joKP/o6Cj/4OEh8iDhIfIg4SHyIOBgqSDgYKkgX9/eHp6dwCDhIfIg4GCpHx9ejeDhIfIg4SHyIOEh8iDhIfIg4SHyIOEh8hTUlI7pqamkLm6uqSmpqaQkZGRe4F/f2mmpqaQkZGRe4F/f2mRkZF7pqamkJGRkXumpqaQkZGRe5GRkXtvbW1XlYuH/5WLh/+Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK1jcndGY3J3RnVwTjSDhZWTbGQwAHVwTjSLjZ24g4WVk4OFlZODhZWTi42duHVwTjSLjZ24g4WVk4uNnbiDhZWTj5a83mxkMAB6gYNtWmxlF8mgp//JoKf/nZCWsXqBg23JoKf/nZCWsXqBg216gYNtWmxlF1psZRd6gYNtVGVdAMmgp/+dkJax5cOF/319eVJ0aoM1fX15Un19eVJ0aoM1fX15UnRqgzWFjH5zfX15Un19eVJ0aoM1cGR8JIWMfnOFjH5zfXlxRoF0SGmEkaTCg4mVrYOJla2DiZWthISAnoSEgJ6DiZWtg4mVrYSEgJ6EhICef31Rfn99UX5/fVF+hISAnm1cZxSRkJrjmZmf/5mZn/+RkJrjiouKzYqLis2ZmZ//mZmf/5mZn/+ZmZ//mZmf/5mZn/+ZmZ//mZmf/5GQmuN9gX2lgoOCdnBwcTWfn5/Zenp7V3l5eVSDg4R5k5OUsW5uby51dHVFfn19Y39+fmeSkpKte3t7Wpubm817e31db29vMoeJh65eW10AZWNkHnR0dF90dHRffX58hJydnv+SkpPVbWxsPnR0dF90dHRfnJ2e/5ydnv+cnZ7/enl4c3R0dF+Ih4idiIeInVlbXzqytLj/iIeInYiHiJ1vb2xmiIeInYiHiJ1vb2xmqqmm6FlbXzqqqaboiIeInUFAPACIh4idgYGBloGBgZaRkZH/gYGBloGBgZaBgYGWkZGR/5GRkf+RkZH/gYGBloGBgZaRkZH/kZGR/5GRkf+RkZH/gYGBlmFhYSa1tbX/pqam2IiHiIlubW1GiIeIiW5tbUZubW1GiIeIiYiHiIlhYWEmbm1tRmFhYSaIh4iJpqam2GFhYSZzcG5Vj4+NpFRRTgBzcG5Vc3BuVVRRTgBUUU4Ac3BuVXNwblVzcG5Vc3BuVXNwblWwsK//sLCv/3NwblWPj42kg3BnW4NwZ1t5aGFCia/A1nloYUKDcGdbg3BnW4NwZ1uDcGdbg3BnW2laUxaJr8DWeWhhQoNwZ1uDcGdbg3BnW317fXORj5G+kY+RvpGPkb6Rj5G+hIWEk4SFhJNeXV4Ao6Cj/5GPkb6EhYSTkY+RvpGPkb6Rj5G+kY+RvoSFhJN6encAfH16N3x9ejd8fXo3gX9/eIOBgqR6encAenp3AHx9ejd8fXo3g4SHyIOEh8h8fXo3fH16N3p6dwB8fXo3b21tV/X19f/19fXh9fX1//X19f/19fX/9fX1//X19f/19fX/9fX1//X19f/19fX/9fX1//X19f/q6+vVb21tV5WLh/+Vi4f/gH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtY3J3RmNyd0Z1cE40bGQwAGxkMAB6e4dig4WVk4OFlZOPlrzeg4WVk2xkMABsZDAAg4WVk3p7h2KDhZWTg4WVk4OFlZOLjZ24eoGDbcmgp/+dkJaxeoGDbVpsZRedkJaxnZCWsXqBg216gYNtWmxlF8mgp//JoKf/VGVdAFRlXQB6gYNteoGDbeXDhf99fXlSdGqDNXRqgzV9fXlShZeOkoWMfnN0aoM1fX15UnRqgzV0aoM1dGqDNXBkfCR0aoM1hYx+c2hkeB6BdEhphJGkwoOJla2DiZWthISAnoSEgJ6DiZWtg4mVrYSEgJ6EhICehISAnoSEgJ5/fVF+g4mVrYSEgJ5tXGcUkZCa44qLis2RkJrjkZCa45GQmuORkJrjiouKzX2BfaV9gX2lfYF9pYqLis19gX2liouKzX2BfaV9gX2ldnFpeYaGhoKIiYiLgoOCdo+PkKJwcHE1np6d1nt7e1p/f35ppqen9WhpaRuRkZCncnFxOHt7fV11dXVHgoOCdnt7fV2HiYeua2poN15bXQBeW10AZWNkHpydnv+cnZ7/nJ2e/15bXQB0dHRfnJ2e/4eJh650dHRfZWNkHl5bXQBoaGgviIeInYiHiJ2Ih4idqqmm6IiHiJ1vb2xmiIeInUFAPACIh4idb29sZoiHiJ1ZW186qqmm6IiHiJ1BQDwAiIeInWpqagCBgYGWdnZ2ToGBgZZ2dnZOdnZ2TmpqagBqamoAdnZ2ToGBgZZ2dnZOgYGBloGBgZZ2dnZOdnZ2TnZ2dk6Ih4iJbm1tRoiHiIlubW1GiIeIiWFhYSZhYWEmUlJSAGFhYSZubW1Gbm1tRmFhYSZSUlIApqam2Kampti1tbX/c3BuVY+PjaRzcG5VsLCv/7Cwr/9zcG5VsLCv/4+PjaRUUU4AsLCv/7Cwr/9UUU4Aj4+NpI+PjaSAs/Xhc3BuVWlaUxZpWlMWYVJLAImvwNZpWlMWaVpTFnloYUJ5aGFCaVpTFmlaUxZhUksAj8LZ/2laUxZ5aGFCeWhhQnloYUKRj5G+hIWEk4SFhJORj5G+hIWEk4SFhJN9e31zXl1eAKOgo/+EhYSTfXt9c5GPkb59e31zkY+RvoSFhJOEhYSTenp3AIWGi/+DhIfIenp3AIOEh8iDhIfIg4SHyIOEh8iDhIfIg4SHyIOBgqSBf394fH16N4WGi/+DhIfIfH16N29tbVfq6+vV6uvr1err69X19fXh6uvr1bm6uqS5urqkubq6pLm6uqTq6+vV9fX14err69X19fXh29zcxlNSUjuVi4f/lYuH/4B/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArWNyd0ZjcndGg4WVk4uNnbiLjZ24enuHYo+WvN6DhZWTg4WVk3VwTjSPlrzej5a83nVwTjSLjZ24i42duIOFlZODhZWTdXBONFpsZRedkJaxeoGDbXqBg21UZV0AWmxlF3qBg216gYNtWmxlF8mgp/+dkJaxeoGDbVpsZRedkJaxVGVdAFpsZReeqZzEfX15UnRqgzVwZHwkdGqDNYWMfnOFl46ShYx+c3RqgzV9fXlShYx+c319eVJ0aoM1cGR8JIWMfnNoZHgegXRIaYSEgJ6DiZWthISAnoSEgJ6EkaTChJGkwoSEgJ6EhICehISAnoSEgJ6EhICehJGkwoOJla1/fVF+aVdRAJmZn/+RkJrjiouKzYqLis19gX2lfYF9pX2BfaV9gX2liouKzYqLis2Ki4rNiouKzX2BfaV9gX2lkZCa432BfaVycnM7lZaWuXR0c0GNjY6bgoOCdnJyczt/fn5ndnZ3S4KDgnZ/fn5neXl5VGtraSGbm5vNbm5tLmxtayd4d3dOh4mHroeJh650dHRfZWNkHl5bXQBlY2QedHR0X4eJh66cnZ7/XltdAF5bXQB4eXhyZWNkHl5bXQBlY2QenJ2e/4iHiJ1ZW186iIeInaqppuiIh4idb29sZoiHiJ1BQDwAsrS4/4iHiJ2Ih4idQUA8ALK0uP+Ih4idWVtfOoiHiJ2BgYGWgYGBloGBgZaBgYGWgYGBlpGRkf+RkZH/gYGBloGBgZaBgYGWgYGBloGBgZaRkZH/kZGR/4GBgZaRkZH/iIeIiW5tbUZubW1GYWFhJmFhYSZubW1GiIeIibW1tf+mpqbYYWFhJmFhYSZSUlIAiIeIibW1tf+1tbX/iIeIiY+PjaRzcG5Vc3BuVY+PjaSPj42ksLCv/3NwblWPj42kZo/Oh4+PjaSPj42kc3BuVVRRTgCPj42kc3BuVVRRTgB1kJ6Iia/A1omvwNaPwtn/ia/A1nWQnoh1kJ6IdZCeiHWQnoh1kJ6Iia/A1o/C2f+Jr8DWdZCeiHWQnoh1kJ6IhIWEk5GPkb6Rj5G+hIWEk4SFhJN9e31zbnJuSF5dXgCjoKP/fXt9c4SFhJN9e31zhIWEk4SFhJOEhYSTkY+Rvnp6dwCDhIfIg4SHyHp6dwB6encAfH16N3x9ejd6encAfH16N3x9ejd8fXo3enp3AHp6dwCDhIfIg4SHyHp6dwBvbW1X29zcxurr69XKy8u1gX9/aS4uLhYYGBgAGBgYABgYGAAYGBgALi4uFoF/f2nKy8u16uvr1dvc3MZvbW1XlYuH/5WLh/+Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtlYuH/5WLh/9jcndGY3J3RoOFlZODhZWTg4WVk2xkMAB1cE40bGQwAHVwTjSPlrzeg4WVk3p7h2KPlrzedXBONGxkMACLjZ24bGQwAHVwTjRabGUXVGVdAHqBg21UZV0AyaCn/52QlrFabGUXeoGDbVpsZRedkJaxeoGDbXqBg21abGUXyaCn/8mgp/+dkJaxhZeOkn19eVJ9fXlShYx+c3BkfCRwZHwkdGqDNX19eVJ0aoM1dGqDNYWXjpKFjH5zfX15UnRqgzV9fXlSaGR4HoF0SGl/fVF+hISAnoSEgJ6EkaTChJGkwoSEgJ5/fVF+f31RfoSEgJ5/fVF+hJGkwoSRpMKEhICef31RfmlXUQBRTkcAUU5HAGNfWTx2cWl5dnFpeWNfWTxRTkcAUU5HAFFORwBjX1k8dnFpeWNfWTxjX1k8UU5HAFFORwBRTkcAoaGh4oKDgnZvb28yeHd3ToWEhHx+fX1jc3NzPmlqaR54d3dOfn19Y3h3d05sbWsniYqKj4+PkKJoaWkbgoOCdoeJh66cnZ7/dHR0X4eJh65lY2QeXltdAGVjZB6HiYeufXx8f15bXQB3dnhoh4mHrl5bXQBlY2QedHR0X5ydnv+ytLj/WVtfOoiHiJ2Ih4idqqmm6G9vbGaqqaboQUA8ALK0uP9vb2xmiIeInUFAPACIh4idiIeInW9vbGaIh4idgYGBlnZ2dk52dnZOdnZ2ToGBgZaRkZH/gYGBlnZ2dk52dnZOgYGBloGBgZZqamoAampqAHZ2dk5qamoAdnZ2Tm5tbUaIh4iJtbW1/6ampthubW1GYWFhJrW1tf+mpqbYiIeIiaampthubW1GYWFhJoiHiImIh4iJbm1tRoiHiIlzcG5VVFFOAI+PjaRzcG5Vj4+NpI+PjaSwsK//c3BuVXNwblVzcG5Vc3BuVXNwblVzcG5Vc3BuVbCwr/+wsK//g3BnW5aAdoyWgHaMloB2jINwZ1uWgHaMg3BnW3WQnoiniHyvloB2jJaAdoyWgHaMg3BnW5aAdoyDcGdbia/A1oSFhJOEhYSThIWEk4SFhJN9e31zhIWEk317fXNeXV4AkY+Rvn17fXN9e31zhIWEk5GPkb6EhYSTfXt9c317fXN8fXo3g4SHyIOEh8iDhIfIg4SHyIWGi/+DhIfIenp3AHp6dwCFhov/hYaL/4OEh8iDhIfIg4SHyIOEh8h6encAb21tV8rLy7XKy8u1b21tVxgYGAAYGBgAGBgYABgYGAAYGBgAGBgYABgYGAAYGBgAb21tV6amppDb3NzGb21tV3h7fo94e36PgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtlYuH/5WLh/+Vi4f/fH5/oWNyd0Z1cE40g4WVk3VwTjSPlrzej5a83oOFlZNsZDAAg4WVk3p7h2KDhZWTg4WVk4OFlZODhZWTbGQwAHp7h2KLjZ24nZCWsVpsZRdUZV0AyaCn/52QlrGdkJaxWmxlF1RlXQCdkJaxWmxlF1psZRdUZV0AyaCn/52QlrF6gYNteoGDbZ6pnMSFjH5zfX15UnRqgzWFjH5zcGR8JHBkfCR0aoM1dGqDNXBkfCR9fXlShYx+c4WMfnN9fXlSdGqDNVNeZwCBdEhpf31RfoSEgJ6EkaTChJGkwoSEgJ5/fVF+gXRIaYF0SGl/fVF+g4mVrYOJla2EhICef31RfoSEgJ5tXGcUmZmf/32BfaWRkJrjmZmf/5mZn/+RkJrjkZCa432BfaWZmZ//mZmf/5mZn/99gX2lmZmf/5GQmuOZmZ//mZmf/29vbzKSkZKrZmZlEn9+fmdsbWsnhYSEfG9vbzKqqan/jIuMlX9/fmmSkZKrhoaGgouKipJ1dXVHkpGSq5eXl72HiYeuh4mHroeJh66cnZ7/dHR0X2VjZB5eW10Ah4mHrpKSk9V9fHx/nJ2e/5ydnv90dHRffX58hIeJh66cnZ7/srS4/4iHiJ1ZW186iIeInaqppuiIh4idiIeInVlbXzqqqabob29sZoiHiJ1ZW186iIeInYiHiJ2Ih4idiIeInZGRkf+RkZH/gYGBlnZ2dk52dnZOgYGBloGBgZZ2dnZOdnZ2TnZ2dk6BgYGWgYGBlnZ2dk52dnZOdnZ2TpGRkf9hYWEmtbW1/6amptiIh4iJiIeIiWFhYSampqbYiIeIiW5tbUaIh4iJiIeIiW5tbUZhYWEmYWFhJoiHiIlubW1Gc3BuVY+PjaRzcG5Vc3BuVW50gVlzcG5Vj4+NpI+PjaRzcG5VVFFOALCwr/9UUU4Ac3BuVbCwr/+Pj42kj4+NpGlaUxaDcGdbg3BnW4NwZ1uDcGdbg3BnW3loYUKJr8DWeWhhQoNwZ1uDcGdbg3BnW4NwZ1uDcGdbaVpTFomvwNZ9e31zfXt9c25ybkh9e31zbnJuSG5ybkh9e31zXl1eAJGPkb6EhYSThIWEk317fXN9e31zhIWEk4SFhJN9e31zfH16N4OBgqSDgYKkg4GCpIF/f3h8fXo3fH16N3p6dwB6encAenp3AHp6dwCDhIfIg4SHyIOEh8iDgYKkenp3AG9tbVempqaQysvLtRgYGAAYGBgAGBgYAC4uLhYuLi4WLi4uFi4uLhYYGBgAGBgYABgYGADb3NzGysvLtW9tbVeVi4f/lYuH/4B/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArYB/gK2Af4CtgH+ArZWLh/+Vi4f/lYuH/2Nyd0ZjcndGi42duHVwTjSPlrzei42duIuNnbh1cE40j5a83oOFlZODhZWTg4WVk3p7h2KLjZ24dXBONIOFlZOPlrzeenuHYnqBg216gYNtVGVdAJ2QlrF6gYNteoGDbVRlXQCdkJaxyaCn/8mgp/+dkJaxWmxlF52QlrF6gYNteoGDbXqBg22Fl46ShYx+c4WMfnN9fXlSdGqDNXRqgzV0aoM1dGqDNXBkfCR0aoM1dGqDNX19eVJ9fXlSfX15UoWMfnNoZHgegXRIaYF0SGmDiZWtg4mVrYSEgJ5/fVF+gXRIaYF0SGl/fVF+hISAnoSEgJ6EhICef31Rfn99UX6DiZWtbVxnFIqLis2Ki4rNkZCa45GQmuN9gX2lfYF9pYqLis19gX2lfYF9pZGQmuORkJrjiouKzZGQmuOKi4rNiouKzYqLis2NjY6bjIuMlaanp/Vra2khm5ubzZSUlLSAgIBtf39+aW1tbSuBgYBwgYGAcHV0dUWSkpKtiIiIiXh4eVBoaWkbh4mHrn1+fIR0dHRfnJ2e/4eJh659fnyEdHR0X5ydnv+cnZ7/kpKT1YeJh650dHRfXltdAHp5eHOcnZ7/lZaX46qppuiIh4idWVtfOqqppuiIh4idiIeInaqppuhBQDwAiIeInVlbXzqIh4idWVtfOllbXzqqqaboiIeInYiHiJ2BgYGWdnZ2TnZ2dk6BgYGWgYGBloGBgZaBgYGWgYGBloGBgZaBgYGWgYGBloGBgZaRkZH/kZGR/5GRkf+RkZH/pqam2KamptiIh4iJbm1tRoiHiIlubW1GYWFhJm5tbUaIh4iJiIeIiW5tbUZhYWEmpqam2IiHiIlhYWEmYWFhJo+PjaRzcG5VVFFOALCwr/9zcG5VVFFOAHNwblVUUU4AsLCv/7Cwr/9zcG5Vj4+NpHNwblVzcG5Vj4+NpI+PjaRhUksAaVpTFmlaUxZpWlMWaVpTFmlaUxZhUksAj8LZ/2FSSwBpWlMWaVpTFmlaUxZpWlMWaVpTFmFSSwCPwtn/bnJuSG5ybkhucm5IbnJuSG5ybkhucm5IbnJuSF5dXgBucm5IbnJuSG5ybkhucm5IbnJuSG5ybkhucm5IbnJuSHp6dwCBf394g4GCpIF/f3iDgYKkfH16N4WGi/+Fhov/g4SHyIOEh8h6encAg4GCpIOBgqSDgYKkg4GCpHp6dwBTUlI7ysvLtaamppAYGBgALi4uFi4uLhYuLi4WLi4uFi4uLhYuLi4WLi4uFi4uLhYYGBgApqamkNvc3MZTUlI7eHt+j3h7fo9jcndGeHt+j2Nyd0ZjcndGY3J3RmNyd0ZjcndGY3J3RmNyd0ZjcndGfH5/oWNyd0Z4e36PeHt+j4OFlZN1cE40i42duIuNnbh6e4dibGQwAHVwTjSPlrzei42duHVwTjRsZDAAbGQwAGxkMAB1cE40g4WVk4OFlZN6gYNteoGDbVpsZRdabGUXnZCWsXqBg216gYNtVGVdAMmgp/+dkJaxeoGDbZ2QlrFabGUXeoGDbVpsZRdUZV0AeYyIdXRqgzWFjH5zfX15Un19eVJ9fXlSdGqDNXRqgzV9fXlSdGqDNXRqgzV0aoM1fX15UoWMfnOFjH5zU15nAIF0SGl/fVF+gXRIaX99UX5/fVF+gXRIaYF0SGl/fVF+hISAnoSEgJ5/fVF+f31RfoSEgJ6DiZWthJGkwmlXUQCKi4rNfYF9pX2BfaWKi4rNkZCa44qLis19gX2ldnFpeZGQmuORkJrjiouKzX2BfaV9gX2lfYF9pX2BfaV9gX2lc3NzPoKCgnN1dXVHdnZ3S46Ojp6Dg4R5gICAbX9/fml7e3tapqal8mtsaySSkpKtcnJzO3x8fWB1dXVHiImIi4eJh66HiYeudHR0X5ydnv+cnZ7/nJ2e/3R0dF90dHRfh4mHroeJh66HiYeudHR0X2hoaC90dHRfXltdAIeJh66qqaboiIeInVlbXzqqqaboWVtfOoiHiJ2qqaboWVtfOoiHiJ1ZW186iIeInYiHiJ1ZW186qqmm6IiHiJ1vb2xmgYGBloGBgZaBgYGWgYGBloGBgZaBgYGWdnZ2TnZ2dk6BgYGWkZGR/5GRkf+BgYGWgYGBlnZ2dk6BgYGWgYGBlmFhYSaIh4iJYWFhJmFhYSZubW1GiIeIiW5tbUZhYWEmbm1tRmFhYSZhYWEmiIeIibW1tf+mpqbYiIeIiW5tbUaPj42kc3BuVbCwr/+Pj42kj4+NpHNwblWAs/Xhc3BuVY+PjaSPj42kc3BuVXNwblWPj42kj4+NpHNwblVUUU4Aia/A1nWQnoh1kJ6IdZCeiHWQnoh1kJ6Iia/A1o/C2f+Jr8DWia/A1nWQnoh1kJ6IdZCeiImvwNaPwtn/j8LZ/2doZyVnaGclZ2hnJWdoZyVnaGclZ2hnJV5dXgBeXV4AXl1eAF5dXgBnaGclZ2hnJWdoZyVnaGclZ2hnJWdoZyV6encAg4SHyIOEh8iDhIfIg4SHyHx9ejeDhIfIg4SHyIOEh8iDhIfIfH16N4OBgqSBf394gX9/eIF/f3h6encAU1JSO5GRkXtTUlI7U1JSO1NSUjtvbW1Xb21tV29tbVdvbW1Xb21tV29tbVdTUlI7U1JSO1NSUjuRkZF7U1JSO3h7fo94e36PY3J3Rnh7fo9jcndGY3J3RmNyd0ZjcndGY3J3RmNyd0ZjcndGY3J3RmNyd0ZjcndGeHt+j3h7fo+DhZWTg4WVk3VwTjR1cE40dXBONIuNnbiPlrzedXBONHVwTjSLjZ24j5a83nVwTjR6e4dienuHYnVwTjR1cE40VGVdAFRlXQCdkJaxyaCn/1RlXQB6gYNteoGDbVpsZRdUZV0AWmxlF3qBg216gYNteoGDbVRlXQDJoKf/yaCn/4WXjpJoZHgeaGR4HmhkeB5oZHgeaGR4HmhkeB59fXlSaGR4HlNeZwBwZHwkcGR8JFNeZwBTXmcAU15nAFNeZwBtXGcUbVxnFGlXUQBtXGcUbVxnFGlXUQBpV1EAaVdRAG1cZxRtXGcUaVdRAGlXUQBtXGcUbVxnFGlXUQBpV1EAUU5HAGNfWTxjX1k8UU5HAFFORwBjX1k8dnFpeXZxaXl2cWl5Y19ZPFFORwBjX1k8UU5HAFFORwBRTkcAUU5HAA==";

export const MAT_NAME_TO_SLOT = {
  grass: 0,
  leaf1: 1, leaf2: 1, leaf3: 1,
  bark: 2,
  stone: 3, curb: 3,
  paving: 4, roof: 4,
  soil: 5,
  brick: 6, brickdark: 6, red: 6,
  wall: 7, trim: 7,
  plaster: 8, white: 8,
  metal: 9, dark: 9,
  glass: 10, glasslight: 10,
  track: 11,
  court: 12,
  water: 13,
  gold: 14,
  wood: 15,
};

export function decodeCaizhiAtlas() {
  const bin = atob(CAIZHI_ATLAS_B64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function parseModel(buffer){
  const d=new DataView(buffer);if(d.getUint32(0,true)!==0x46546c67)throw Error('Invalid GLB header');const jl=d.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jl))),bo=28+jl;
  const read=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType],cols={SCALAR:1,VEC3:3,VEC4:4}[a.type]||3;return new type(buffer,bo+(v.byteOffset||0)+(a.byteOffset||0),a.count*cols)};
  const mats=(j.materials||[{name:'default',pbrMetallicRoughness:{baseColorFactor:[0.7,0.7,0.7,1]}}]).map(m=>({name:m.name||'default',matSlot:MAT_NAME_TO_SLOT[m.name]??-1,color:(m.pbrMetallicRoughness?.baseColorFactor||[0.7,0.7,0.7]).slice(0,3)})),groups=mats.map(()=>[]);let triangles=0;
  const active=new Set();function visit(i){const n=j.nodes[i];if(n.mesh!==undefined)active.add(n.mesh);(n.children||[]).forEach(visit)}j.scenes[j.scene||0].nodes.forEach(visit);
  const rawMeshes=[];
  for(const mi of active){
    const mName=j.meshes[mi].name||('mesh_'+mi),prims=[];
    for(const p of j.meshes[mi].primitives){
      const pos=read(p.attributes.POSITION),normal=p.attributes.NORMAL!==undefined?read(p.attributes.NORMAL):new Float32Array(pos.length),idx=read(p.indices);
      let vc=null;
      if(p.attributes.COLOR_0!==undefined){
        const rawC=read(p.attributes.COLOR_0);
        const step=Math.round(rawC.length/(pos.length/3));
        vc=new Float32Array(pos.length);
        const normFactor=rawC instanceof Uint16Array?65535:1;
        for(let k=0,v=0;k<pos.length;k+=3,v+=step){
          vc[k]=rawC[v]/normFactor;vc[k+1]=rawC[v+1]/normFactor;vc[k+2]=rawC[v+2]/normFactor;
        }
      }
      triangles+=idx.length/3;groups[p.material||0].push({pos,normal,idx,vc});prims.push({mat:p.material||0,pos,normal,idx,vc});
    }
    rawMeshes.push({name:mName,prims});
  }
  const merged=[];groups.forEach((g,mi)=>{if(!g.length)return;const pcount=g.reduce((s,x)=>s+x.pos.length,0),icount=g.reduce((s,x)=>s+x.idx.length,0),pos=new Float32Array(pcount),normal=new Float32Array(pcount),idx=new Uint32Array(icount),hasVC=g.some(x=>x.vc),vc=hasVC?new Float32Array(pcount):null;let p=0,i=0;for(const a of g){pos.set(a.pos,p);normal.set(a.normal,p);if(vc&&a.vc)vc.set(a.vc,p);for(let k=0;k<a.idx.length;k++)idx[i+k]=a.idx[k]+p/3;i+=a.idx.length;p+=a.pos.length}merged.push({...mats[mi],color:vc||mats[mi].color,pos,normal,idx})});
  return{groups:merged,triangles,nodes:j.nodes.length,document:j,mats,rawMeshes};
}

function makeBox(x,y,z,w,h,d,color){
  const v=[[x-w/2,y-h/2,z-d/2],[x+w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z-d/2],[x-w/2,y+h/2,z-d/2],[x-w/2,y-h/2,z+d/2],[x+w/2,y-h/2,z+d/2],[x+w/2,y+h/2,z+d/2],[x-w/2,y+h/2,z+d/2]],f=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,4,7],[0,7,3],[1,2,6],[1,6,5],[3,7,6],[3,6,2],[0,1,5],[0,5,4]],pos=[],normal=[];
  f.forEach(a=>{const n=V3.unit(V3.cross(V3.sub(v[a[1]],v[a[0]]),V3.sub(v[a[2]],v[a[0]])));for(const i of a){pos.push(...v[i]);normal.push(...n)}});return{pos:new Float32Array(pos),normal:new Float32Array(normal),idx:new Uint32Array(pos.length/3).map((_,i)=>i),color};
}
function lightMatrix(model){
  const c=model.center||[0,3,420];
  return M4.mul(M4.ortho(-370,370,-370,370,10,1500),M4.look([c[0]-360,c[1]+647,c[2]+240],c));
}
function r277ShadowFrame(rig){
  const [x,,z]=rig.target,width=rig.canvas.clientWidth,height=Math.max(1,rig.canvas.clientHeight);
  const cx=Math.round(x/16)*16,cz=Math.round(z/16)*16;
  const range=Math.max(72,Math.min(600,Math.ceil(rig.height*Math.max(1,width/height)*.86/32)*32));
  const target=[cx,11,cz],eye=V3.add(target,V3.scale(R277_SUN,735));
  return {key:[cx,cz,range].join(':'), matrix:M4.mul(M4.ortho(-range,range,-range,range,1,1420),M4.look(eye,target))};
}
function mergeParts(parts){const n=parts.reduce((s,p)=>s+p.pos.length,0),pos=new Float32Array(n),normal=new Float32Array(n),color=new Float32Array(n),idx=new Uint32Array(n/3);let off=0;for(const p of parts){pos.set(p.pos,off);normal.set(p.normal,off);if(p.color.length===p.pos.length){color.set(p.color,off);}else{for(let k=0;k<p.pos.length;k+=3)color.set(p.color,off+k);}off+=p.pos.length}for(let i=0;i<idx.length;i++)idx[i]=i;return{pos,normal,color,idx}}

const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aColor;
layout(location=3) in vec2 aTexCoord;
layout(location=4) in float aFootOffset;
layout(location=5) in vec4 aWeather;
uniform vec2 uFootRight;
uniform mat4 uVP;
uniform mat4 uLight;
uniform bool uVertexColor;
uniform vec3 uColor;
out vec3 N;
out vec3 C;
out vec4 S;
out vec3 P;
out vec2 vTexCoord;
flat out int vWeatherCode;
out vec3 vWeatherLocal;
void main(){
 vTexCoord=aTexCoord;
 vWeatherCode=int(aWeather.x);
 vWeatherLocal=aWeather.yzw;
 P=aPos+vec3(uFootRight.x*aFootOffset,0.,uFootRight.y*aFootOffset);
 N=aNormal;
 C=uVertexColor?aColor:uColor;
 S=uLight*vec4(P,1.);
 gl_Position=uVP*vec4(P,1.);
}`;

const FS=`#version 300 es
precision highp float;
in vec3 N;
in vec3 C;
in vec4 S;
in vec3 P;
in vec2 vTexCoord;
flat in int vWeatherCode;
in vec3 vWeatherLocal;
uniform sampler2D uMapImage;
uniform int uMapImageMode;
uniform int uR277Material;
uniform bool uCircuitLight;
uniform bool uGridReceiverOn;
uniform vec4 uGridReceiver;
uniform vec3 uR277Sun;
uniform sampler2D uR277Contact;
uniform vec4 uR277World;
uniform sampler2D uR277ReliefA;
uniform sampler2D uR277ReliefB;
uniform vec4 uR277ReliefBoxA;
uniform vec4 uR277ReliefBoxB;
uniform vec2 uR277ReliefHeight;
uniform sampler2D uR277FacadeWeather;
uniform int uR277WeatherSize;
uniform sampler2D uShadow;
uniform sampler2D uAtlas;
uniform sampler2D uTerrain;
uniform vec4 uTerrainBounds;
uniform vec2 uTerrainHeight;
uniform float uTerrainUp;
uniform bool uTerrainSurface;
uniform bool uShadows;
uniform float uLightness;
uniform vec3 uPlayerPos;
uniform vec2 uFacing;
uniform bool uVisionActive;
uniform int uMatSlot;
uniform int uWallCount;
uniform vec4 uWalls[8];
out vec4 outColor;

float hash21(vec2 p){
 p=fract(p*vec2(234.34,435.345));
 p+=dot(p,p+34.23);
 return fract(p.x*p.y);
}
float vnoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
            mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);
}

// Sample 16x16 sub-tile slot (0..15) from 256x16 caizhi.zip Texture Atlas
vec4 sampleAtlas(int slot, vec2 uv){
 vec2 tileUV=fract(uv);
 float u=(float(clamp(slot,0,15))+clamp(tileUV.x,0.03,0.97))/16.0;
 float v=clamp(tileUV.y,0.03,0.97);
 return texture(uAtlas,vec2(u,v));
}

// 2D Line Segment Intersection for True Wall-Occlusion Raycast Fog-of-War
float ccw(vec2 A, vec2 B, vec2 C){
 return (C.y-A.y)*(B.x-A.x)-(B.y-A.y)*(C.x-A.x);
}
bool segIntersect(vec2 A, vec2 B, vec2 C, vec2 D){
 return (ccw(A,C,D)*ccw(B,C,D)<0.0)&&(ccw(A,B,C)*ccw(A,B,D)<0.0);
}

vec4 reliefAt(sampler2D map,vec4 box,float height){
 if(height<=0.)return vec4(0.);
 vec2 corner=box.zw-box.xy;
 vec2 uv=(P.xz-box.xy)/corner;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return vec4(0.);
 vec4 s=texture(map,uv);
 if(s.a<=0.)return vec4(0.);
 vec2 stepUV=1./vec2(textureSize(map,0)),stepWorld=corner*stepUV;
 vec4 e=texture(map,uv+vec2(stepUV.x,0.)),w=texture(map,uv-vec2(stepUV.x,0.));
 vec4 a=texture(map,uv+vec2(0.,stepUV.y)),b=texture(map,uv-vec2(0.,stepUV.y));
 vec2 slope=vec2(mix(s.r,e.r,e.a)-mix(s.r,w.r,w.a),mix(s.r,a.r,a.a)-mix(s.r,b.r,b.a))*height/stepWorld*.5;
 return vec4(clamp(slope,vec2(-.32),vec2(.32))*s.a,s.g*s.a,(1.-s.b)*s.a);
}

void main(){
 vec4 authoredColor=vec4(0.);
 if(uMapImageMode>0){
  authoredColor=texture(uMapImage,vTexCoord);
  if(authoredColor.a<.5)discard;
  if(uMapImageMode==1){outColor=vec4(authoredColor.rgb,1.);return;}
 }
 vec3 n=normalize(N);
 vec3 an=abs(n);
 vec2 uv=an.y>0.65?P.xz:(an.x>an.z?P.zy:P.xy);

 float lum=dot(C,vec3(0.299,0.587,0.114));
 bool isPitchBlack=lum<0.008;
 bool isGrass=(uMatSlot==0)||((uMatSlot<0)&&(n.y>0.65)&&(C.g>C.r*1.12)&&(C.g>C.b*1.25));
 bool isWarmWood=(uMatSlot==15)||((uMatSlot<0)&&(C.r>C.g*1.18)&&(C.g>C.b*1.15)&&(lum>0.02));
 bool isBrickWall=(uMatSlot==6)||((uMatSlot<0)&&(an.y<0.45)&&(C.r>C.g*1.12)&&(C.b<C.r*0.75)&&(lum>0.03));
 bool isTileWall=(uMatSlot==8||uMatSlot==12)||((uMatSlot<0)&&(an.y<0.45)&&(C.b>C.r*1.05)&&(lum>0.04));

 bool isDynamicActor=(uMatSlot==-2);
 vec3 texTint=vec3(1.0);
 float heightVal=0.5;
 float specPower=isDynamicActor?0.24:0.0;

 bool hasWeather=uR277Material>0&&uR277WeatherSize>0&&vWeatherCode>0;
 if(!isPitchBlack&&!isDynamicActor&&!hasWeather){
  if(isGrass){
   vec4 at=sampleAtlas(0,P.xz*0.85);
   float g1=vnoise(P.xz*3.8);
   float g2=vnoise(P.xz*16.0);
   float pathWear=smoothstep(0.2,0.8,vnoise(P.xz*0.35));
   float modFactor=0.84+0.18*g1+0.10*g2-0.07*pathWear;
   texTint=mix(vec3(1.0),at.rgb*2.0,0.28)*modFactor;
   heightVal=at.a*0.6+g2*0.4;
  }else if(isWarmWood){
   vec4 at=sampleAtlas(15,uv*vec2(1.0,0.5));
   float plankX=fract(uv.x*2.0);
   float plankY=fract(uv.y*1.0);
   float seam=smoothstep(0.0,0.04,plankX)*smoothstep(0.0,0.03,plankY);
   float grain=sin(uv.y*48.0+vnoise(uv*6.0)*5.0)*0.05;
   float plankId=hash21(floor(uv*vec2(2.0,1.0)));
   texTint=mix(vec3(1.0),at.rgb*1.95,0.32)*(0.90+0.11*plankId+grain)*(0.84+0.16*seam);
   heightVal=at.a*seam;
   specPower=0.14;
  }else if(isBrickWall){
   vec4 at=sampleAtlas(6,uv*0.9);
   vec2 buv=uv*vec2(2.2,4.5);
   buv.x+=0.5*mod(floor(buv.y),2.0);
   vec2 bf=fract(buv);
   float mortar=smoothstep(0.0,0.07,bf.x)*smoothstep(0.0,0.11,bf.y)*smoothstep(1.0,0.93,bf.x)*smoothstep(1.0,0.89,bf.y);
   float brickVar=hash21(floor(buv))*0.15-0.07;
   texTint=mix(vec3(0.72),mix(vec3(1.0),at.rgb*1.95,0.30)*(1.0+brickVar),mortar);
   heightVal=mortar*0.75+at.a*0.25;
  }else if(isTileWall){
   int slot=uMatSlot>=0?uMatSlot:8;
   vec4 at=sampleAtlas(slot,uv*1.25);
   vec2 tuv=fract(uv*2.5);
   float grout=smoothstep(0.0,0.055,tuv.x)*smoothstep(0.0,0.055,tuv.y);
   texTint=mix(vec3(0.74),mix(vec3(1.0),at.rgb*1.95,0.25),grout);
   heightVal=grout;
   specPower=0.28;
  }else if(uMatSlot>=0){
   vec4 at=sampleAtlas(uMatSlot,uv*0.75);
   float nDetail=vnoise(uv*10.0)*0.08;
   texTint=mix(vec3(1.0),at.rgb*1.98,0.26)*(0.94+nDetail);
   heightVal=at.a;
   specPower=(uMatSlot==9||uMatSlot==10||uMatSlot==13||uMatSlot==14)?0.24:0.08;
  }else if(an.y<0.45){
   vec4 at=sampleAtlas(7,uv*0.8);
   float stucco=vnoise(uv*12.0)*0.07;
   float panelSeam=smoothstep(0.0,0.025,fract(uv.y*3.0));
   texTint=mix(vec3(1.0),at.rgb*1.95,0.22)*(0.93+stucco)*(0.93+0.07*panelSeam);
   heightVal=at.a*panelSeam;
  }else{
   vec4 at=sampleAtlas(4,P.xz*0.65);
   vec2 fuv=fract(P.xz*1.0);
   float gridSeam=smoothstep(0.0,0.035,fuv.x)*smoothstep(0.0,0.035,fuv.y);
   float aggregate=vnoise(P.xz*9.0)*0.09;
   texTint=mix(vec3(1.0),at.rgb*1.95,0.24)*(0.90+aggregate)*(0.90+0.10*gridSeam);
   heightVal=at.a*gridSeam;
   specPower=0.10;
  }
 }

 vec3 dPdx=dFdx(P);
 vec3 dPdy=dFdy(P);
 float dHdx=dFdx(heightVal);
 float dHdy=dFdy(heightVal);
 vec3 surfGrad=dHdx*normalize(dPdx+vec3(1e-5))+dHdy*normalize(dPdy+vec3(1e-5));
 vec3 bumpedN=isPitchBlack?n:normalize(n-surfGrad*0.28);
 vec4 groundDetail=vec4(0.);
 if(uR277Material>0){
  bumpedN=n;
  if(uR277Material==1&&n.y>.90){
   groundDetail=reliefAt(uR277ReliefA,uR277ReliefBoxA,uR277ReliefHeight.x);
   if(dot(groundDetail,groundDetail)<.00001)groundDetail=reliefAt(uR277ReliefB,uR277ReliefBoxB,uR277ReliefHeight.y);
   bumpedN=normalize(n+vec3(-groundDetail.x,0.,-groundDetail.y)*.63);
  }
 }

 float groundAO=1.0;
 if(!isPitchBlack&&an.y<0.4){
  float hAboveFloor=abs(P.y-3.32);
  groundAO=0.73+0.27*smoothstep(0.0,0.58,hAboveFloor);
 }
 float normEdge=isDynamicActor?0.0:clamp(length(fwidth(n))*0.55,0.0,0.18);

 vec3 l=uR277Material>0?uR277Sun:normalize(vec3(-.48,.82,.31));
 vec3 vDir=normalize(vec3(0.45,0.68,0.58));
 vec3 hVec=normalize(l+vDir);
 float nd=max(dot(bumpedN,l),0.);
 float rim=isDynamicActor?pow(1.0-max(dot(n,vDir),0.0),2.4)*0.22:0.0;
 float spec=specPower*pow(max(dot(bumpedN,hVec),0.0),24.0)+rim;

 float shadow=0.;
 vec3 sc=S.xyz/S.w*.5+.5;
 if(uShadows&&sc.x>0.&&sc.x<1.&&sc.y>0.&&sc.y<1.&&sc.z>0.&&sc.z<1.){
  float bias=max(.0007*(1.-nd),.00025);
  for(int x=0;x<=1;x++)for(int y=0;y<=1;y++){
   float z=texture(uShadow,sc.xy+(vec2(x,y)-0.5)/2048.).r;
   shadow+=sc.z-bias>z?1.:0.;
  }
  shadow*=0.25;
 }
 float hemi=.64+.16*max(bumpedN.y,0.);
 vec3 baseCol=uMapImageMode>0?pow(authoredColor.rgb,vec3(2.2)):C*texTint*groundAO;
 // Mode 3 keeps UV pigment and vertex albedo separate for the exterior
 // contour mesh. Native atlas copies (1) and lit surfaces (2) are unchanged.
 if(uMapImageMode==3)baseCol*=C;
 if(uTerrainSurface&&n.y>uTerrainUp&&P.y>=uTerrainHeight.x&&P.y<uTerrainHeight.y){
  vec2 terrainUV=(P.xz-uTerrainBounds.xy)/(uTerrainBounds.zw-uTerrainBounds.xy);
  if(all(greaterThanEqual(terrainUV,vec2(0.)))&&all(lessThan(terrainUV,vec2(1.)))){
   vec4 mat=texture(uTerrain,terrainUV);
   baseCol=mix(baseCol,pow(mat.rgb,vec3(2.2)),mat.a);
  }
 }
 vec3 c=baseCol*(hemi+nd*.68*(1.-shadow*.72))*uLightness;
 if(!isPitchBlack)c+=vec3(normEdge*0.035+spec*(1.-shadow*.8)*0.12);
 if(uR277Material>0){
  // Fill stays legible in shade; a single directional source models
  // planes. Dull stone tracks the drawing, only trim catches a glint.
  float up=max(n.y,0.);
  vec3 sky=vec3(.68,.73,.77)+up*vec3(.13,.13,.12);
  vec3 daylight=vec3(1.00,.91,.79)*nd*.58;
  float receiver=1.-shadow*.87;
  float contact=0.;
  if(uR277Material==1&&uShadows&&n.y>.9){
   vec2 uv=(P.xz-uR277World.xy)/(uR277World.zw-uR277World.xy);
   if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.))))contact=texture(uR277Contact,uv).r;
  }
  float rough=uR277Material==3?.24:uR277Material==4?.43:uR277Material==5?.73:.86;
  rough=mix(rough,.48,groundDetail.w*.38);
  if(hasWeather){
   // One registered profile per solid part, not a camera- or screen-space print.
   // Atlas RGB is pigment contrast; alpha marks actual chip/patina/clouding.
   int profile=1+(vWeatherCode-1)%4, variant=((vWeatherCode-1)/4)%4;
   int index=profile==2?1:profile==3?2:0;
   // Keep marks upright on vertical architecture, even when camera spins.
   bool localU=an.y<.65&&(vWeatherCode>16||index==1);
   bool localV=an.y<.65&&(profile==4||index==1);
   float vertical=localV?vWeatherLocal.x:an.y>.65?uv.y*.165:uv.y*.22;
   vec2 grainUV=vec2(localU?(an.x>an.z?vWeatherLocal.z:vWeatherLocal.y):uv.x*.185,vertical);
   vec2 uvRate=fwidth(grainUV)*float(uR277WeatherSize);
   float readable=1.-smoothstep(.85,2.5,max(uvRate.x,uvRate.y));
   float v=localV?clamp(grainUV.y,0.,.99999):fract(grainUV.y);
   float u=localU?clamp(grainUV.x,0.,.99999):fract(grainUV.x);
   ivec2 pixel=ivec2(vec2(u,v)*float(uR277WeatherSize));
   vec4 marks=texelFetch(uR277FacadeWeather,pixel+ivec2(index,variant)*uR277WeatherSize,0);
   float baseWear=(1.-smoothstep(3.16,4.6,P.y))*(1.-an.y);
   float strength=(profile==4?.50:index==1?.49:.42)*marks.a*readable;
   // Multipliers around 1.0 are composed in linear light; no blanket hue veil.
   baseCol*=mix(vec3(1.),marks.rgb*(255./128.),strength);
   baseCol*=mix(vec3(1.),vec3(.92,.94,.90),baseWear*.61);
   if(index==1)rough=mix(rough,.63,marks.a*readable*.55);
   else if(index==2)rough=mix(rough,.73,marks.a*readable*.31);
  }
  float shine=pow(max(dot(bumpedN,hVec),0.),mix(42.,12.,rough))*(1.-rough)*nd*receiver;
  float socket=(1.-contact*.32)*(1.-groundDetail.z*.13);
  c=(baseCol*(sky+daylight*receiver)*socket+vec3(.15,.14,.11)*shine)*uLightness;
  if(uGridReceiverOn&&uR277Material==1&&n.y>.9&&P.y<3.05){
   vec2 midpoint=(uGridReceiver.xy+uGridReceiver.zw)*.5;
   vec2 radius=(uGridReceiver.zw-uGridReceiver.xy)*.5;
   float spot=1.-smoothstep(.18,1.,length((P.xz-midpoint)/radius));
   c+=baseCol*vec3(.73,.37,.13)*spot; // local receiver only, no change elsewhere
  }
 }

 if(uCircuitLight)c=max(c,C*.94); // physical lens/line only, still subject to the same visibility rules

 // Real-Time 360-degree Vision Cone + True Wall-Occlusion Raycast Fog-of-War
 if(uVisionActive&&!isPitchBlack){
  vec2 toFrag=P.xz-uPlayerPos.xz;
  float dist=length(toFrag);
  bool wallOccluded=false;
  if(uWallCount>0&&dist>1.2&&P.y<5.8){
   vec2 targetPt=uPlayerPos.xz+toFrag*0.92;
   for(int wi=0;wi<8;wi++){
    if(wi>=uWallCount)break;
    vec4 wSeg=uWalls[wi];
    if(segIntersect(uPlayerPos.xz,targetPt,wSeg.xy,wSeg.zw)){
     wallOccluded=true;
     break;
    }
   }
  }
  if(wallOccluded){
   vec3 occCol=vec3(dot(c,vec3(0.299,0.587,0.114))*0.18);
   c=mix(c,occCol,0.68);
  }else if(dist>5.2){
   vec2 dir=toFrag/max(dist,0.001);
   float align=dot(dir,normalize(uFacing));
   float inCone=smoothstep(-0.18,0.38,align);
   float distFade=smoothstep(5.2,18.0,dist);
   float fogWeight=(1.0-inCone)*distFade*0.42;
   vec3 fogCol=vec3(dot(c,vec3(0.299,0.587,0.114))*0.32);
   c=mix(c,fogCol,fogWeight);
   c*=1.0+inCone*smoothstep(26.0,4.0,dist)*0.08;
  }
 }

 outColor=vec4(pow(max(c,vec3(0.)),vec3(1./2.2)),1.);
}`;

const DVS=`#version 300 es
layout(location=0) in vec3 aPos;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aPos,1.);}`;
const DFS=`#version 300 es
precision highp float;out vec4 outColor;void main(){outColor=vec4(1.);}`;

// Screen-door flecks in the survivor's shoulder-light pigment. Solid samples
// remain interspersed with the actual roofing colour; the roof never fades.
const TRACE_FS=`#version 300 es
precision highp float;
out vec4 outColor;
void main(){
  float grain=mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.);
  outColor=vec4(.76,.85,.72,grain<1.?.28:.65);
}`;

export function mapLayerVisible(group,rig){
  const top=Math.abs(rig.pitch-Math.PI/2)<1e-7;
  return !group.tiledView||group.tiledView==='all'||group.tiledView===(top?'north':'angled');
}

// Only the observation supplied by the active outdoor scene reaches this
// pass. Keeping the three states distinct also invalidates the 2D cache
// when a cable drops, without polling the mission ledger from a renderer.
function northWatchStage(renderer){
  const grid=renderer.centralGrid;
  return grid?.active===true ? (grid.connected===true ? 2 : 1) : 0;
}
export function sceneLayerVisible(group,renderer){
  if(!mapLayerVisible(group,renderer.rig))return false;
  if(!group.tiledSignal&&!group.tiledScenario)return true;
  if(renderer.model!==renderer.outdoorModel||!renderer.model.tiledLook)return false;
  if(group.tiledSignal==='east-distribution')return !!renderer.gridRestored;
  if(group.tiledSignal==='north-watch')return northWatchStage(renderer)===2;
  return !group.tiledSignal&&group.tiledScenario==='north-watch'&&northWatchStage(renderer)>0;
}

// Tree cards are already grouped by texture and material. Only an opaque
// texel in front of the local survivor wins the depth/stencil test: the
// fragment shader discards transparent margins before they can mark it.
// Keep the original architecture flags and prop cards independent.
export function receivesLocalTrace(g){
  return !!g.tiledStructure||!!(g.billboard&&g.tiledView==='angled'&&
    g.tiledTextureMode===2&&g.tiledMaterial===R277_MATERIAL.leaf);
}

class OfflineRenderer{
  constructor(canvas,model,rig){
    this.name='Offline WebGL 2';this.canvas=canvas;this.rig=rig;this.gl=canvas.getContext('webgl2',{antialias:true,alpha:false,stencil:!!model.tiledLook,preserveDrawingBuffer:true});if(!this.gl)throw Error('WebGL 2 unavailable. Enable browser hardware acceleration.');const gl=this.gl;this.program=this.programFor(VS,FS);this.depthProgram=this.programFor(DVS,DFS);this.traceProgram=model.tiledLook?this.programFor(DVS,TRACE_FS):null;this.outdoorModel=model;this.tiledTextures=new WeakMap();this.contactTextures=new WeakMap();this.model=model;this.groups=model.groups.map(g=>({...g,matSlot:g.matSlot??MAT_NAME_TO_SLOT[g.name]??-1,gpu:this.buffer(g)}));this.lightVP=lightMatrix(model);this.shadows=true;this.lightness=1;this.dirtyShadow=true;this.dynamic=null;
    this.playerPos=[61,3.5,375];this.facing=[0,-1];this.visionActive=true;this.walls=[];const dbg=gl.getExtension('WEBGL_debug_renderer_info');const rStr=String(gl.getParameter(dbg?dbg.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'');this.isSwiftShader=/SwiftShader|llvmpipe|Software/i.test(rStr);
    this.shadow=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.shadow);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,2048,2048,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.atlas=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.atlas);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,16,0,gl.RGBA,gl.UNSIGNED_BYTE,decodeCaizhiAtlas());gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    this.fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.shadow,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)this.shadows=false;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.enable(gl.DEPTH_TEST);this.error=0;
    this.resScale=this.isSwiftShader?0.65:0.75;
    this.u={
      dVP:gl.getUniformLocation(this.depthProgram,'uVP'),
      traceVP:this.traceProgram?gl.getUniformLocation(this.traceProgram,'uVP'):null,
      vp:gl.getUniformLocation(this.program,'uVP'),
      mapImage:gl.getUniformLocation(this.program,'uMapImage'),
      mapImageMode:gl.getUniformLocation(this.program,'uMapImageMode'),
      footRight:gl.getUniformLocation(this.program,'uFootRight'),
      r277Material:gl.getUniformLocation(this.program,'uR277Material'),
      circuitLight:gl.getUniformLocation(this.program,'uCircuitLight'),
      gridReceiverOn:gl.getUniformLocation(this.program,'uGridReceiverOn'),
      gridReceiver:gl.getUniformLocation(this.program,'uGridReceiver'),
      r277Sun:gl.getUniformLocation(this.program,'uR277Sun'),
      r277Contact:gl.getUniformLocation(this.program,'uR277Contact'),
      r277World:gl.getUniformLocation(this.program,'uR277World'),
      r277ReliefA:gl.getUniformLocation(this.program,'uR277ReliefA'),
      r277ReliefB:gl.getUniformLocation(this.program,'uR277ReliefB'),
      r277ReliefBoxA:gl.getUniformLocation(this.program,'uR277ReliefBoxA'),
      r277ReliefBoxB:gl.getUniformLocation(this.program,'uR277ReliefBoxB'),
      r277ReliefHeight:gl.getUniformLocation(this.program,'uR277ReliefHeight'),
      r277FacadeWeather:gl.getUniformLocation(this.program,'uR277FacadeWeather'),
      r277WeatherSize:gl.getUniformLocation(this.program,'uR277WeatherSize'),
      light:gl.getUniformLocation(this.program,'uLight'),
      shadow:gl.getUniformLocation(this.program,'uShadow'),
      atlas:gl.getUniformLocation(this.program,'uAtlas'),
      terrain:gl.getUniformLocation(this.program,'uTerrain'),
      terrainBounds:gl.getUniformLocation(this.program,'uTerrainBounds'),
      terrainHeight:gl.getUniformLocation(this.program,'uTerrainHeight'),
      terrainUp:gl.getUniformLocation(this.program,'uTerrainUp'),
      terrainSurface:gl.getUniformLocation(this.program,'uTerrainSurface'),
      shadows:gl.getUniformLocation(this.program,'uShadows'),
      lightness:gl.getUniformLocation(this.program,'uLightness'),
      playerPos:gl.getUniformLocation(this.program,'uPlayerPos'),
      facing:gl.getUniformLocation(this.program,'uFacing'),
      visionActive:gl.getUniformLocation(this.program,'uVisionActive'),
      wallCount:gl.getUniformLocation(this.program,'uWallCount'),
      walls:gl.getUniformLocation(this.program,'uWalls'),
      vertexColor:gl.getUniformLocation(this.program,'uVertexColor'),
      matSlot:gl.getUniformLocation(this.program,'uMatSlot'),
      color:gl.getUniformLocation(this.program,'uColor'),
    };
  }
  contactTextureFor(field){
    if(this.contactTextures.has(field))return this.contactTextures.get(field);
    const gl=this.gl,texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,field.width,field.height,0,gl.RGBA,gl.UNSIGNED_BYTE,field.rgba);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.contactTextures.set(field,texture);
    return texture;
  }
  mapTextureFor(image,unit=this.gl.TEXTURE3){
    if(this.tiledTextures.has(image))return this.tiledTextures.get(image);
    const gl=this.gl,texture=gl.createTexture();
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.tiledTextures.set(image,texture);
    return texture;
  }
  setGroundMaterial(terrain){
    const gl=this.gl;
    if(this.terrainTexture)gl.deleteTexture(this.terrainTexture);
    this.terrain=terrain;
    this.terrainTexture=gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D,this.terrainTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,terrain.width,terrain.height,0,gl.RGBA,gl.UNSIGNED_BYTE,terrain.rgba);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  programFor(v,f){const g=this.gl,p=g.createProgram();for(const [t,s]of[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const sh=g.createShader(t);g.shaderSource(sh,s);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));g.attachShader(p,sh)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p}
  buffer(g){const gl=this.gl,vao=gl.createVertexArray(),buffers=[];gl.bindVertexArray(vao);[[g.pos,0,3],[g.normal,1,3],[g.color,2,3],[g.uv,3,2],[g.billboard,4,1],[g.weather,5,4]].forEach(([a,i,n])=>{if(!a||!ArrayBuffer.isView(a))return;const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,0,0)});const ix=gl.createBuffer();buffers.push(ix);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ix);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.idx,gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,buffers,count:g.idx.length}}
  setModel(model){if(this.model===model)return;const gl=this.gl;for(const g of this.groups){gl.deleteVertexArray(g.gpu.vao);g.gpu.buffers.forEach(b=>gl.deleteBuffer(b));}this.model=model;this.groups=model.groups.map(g=>({...g,matSlot:g.matSlot??MAT_NAME_TO_SLOT[g.name]??-1,gpu:this.buffer(g)}));this.lightVP=lightMatrix(model);this.r277ShadowKey='';this.dirtyShadow=true;}
  setDynamic(parts){const gl=this.gl;if(this.dynamic){gl.deleteVertexArray(this.dynamic.vao);this.dynamic.buffers.forEach(b=>gl.deleteBuffer(b))}this.dynamic=this.buffer(mergeParts(parts));this.localSurvivor=localSurvivorRange(parts);this.dynamicCover=this.localSurvivor&&friendlyCoverRuns(parts)}
  render(){const gl=this.gl,c=this.canvas,u=this.u,ratio=Math.min(devicePixelRatio||1,1.25)*(this.resScale||0.75),w=Math.max(320,Math.round(c.clientWidth*ratio)),h=Math.max(240,Math.round(c.clientHeight*ratio));if(c.width!==w||c.height!==h){c.width=w;c.height=h;this.rig.update()}
    const look=this.model===this.outdoorModel?this.model.tiledLook:null;
    const angled=Math.abs(this.rig.pitch-Math.PI/2)>=1e-7;
    const trace=look&&angled&&this.rig.height<480&&this.localSurvivor;
    if(look&&angled&&this.shadows){
      const shadowFrame=r277ShadowFrame(this.rig);
      if(shadowFrame.key!==this.r277ShadowKey){
        this.r277ShadowKey=shadowFrame.key;this.lightVP=shadowFrame.matrix;this.dirtyShadow=true;
      }
    }
    if(this.dirtyShadow&&this.shadows&&(!look||angled)){gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(this.depthProgram);gl.uniformMatrix4fv(u.dVP,false,this.lightVP);for(const g of this.groups){if(g.tiledSignal||(g.tiledAsset&&!g.tiledCastShadow)||g.tiledView==='north')continue;gl.bindVertexArray(g.gpu.vao);gl.drawElements(gl.TRIANGLES,g.gpu.count,gl.UNSIGNED_INT,0)}gl.bindFramebuffer(gl.FRAMEBUFFER,null);this.dirtyShadow=false}
    if(trace){
      gl.enable(gl.STENCIL_TEST);gl.stencilMask(1);
      gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
    }
    gl.viewport(0,0,w,h);const ln=this.lightness??1;gl.clearColor(.06*ln,.09*ln,.08*ln,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|(trace?gl.STENCIL_BUFFER_BIT:0));const p=this.program;gl.useProgram(p);gl.uniformMatrix4fv(u.vp,false,this.rig.vp);gl.uniformMatrix4fv(u.light,false,this.lightVP);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.shadow);gl.uniform1i(u.shadow,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.atlas);gl.uniform1i(u.atlas,1);
    const outdoorTerrain=this.terrain&&this.model===this.outdoorModel;
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.terrainTexture??this.atlas);gl.uniform1i(u.terrain,2);
    if(outdoorTerrain){
      gl.uniform4fv(u.terrainBounds,this.terrain.bounds);
      gl.uniform2fv(u.terrainHeight,GROUND_HEIGHT_BAND);
      gl.uniform1f(u.terrainUp,GROUND_UP);
    }
    gl.uniform1i(u.shadows,this.shadows);gl.uniform1f(u.lightness,ln);
    gl.uniform3fv(u.playerPos,this.playerPos);
    gl.uniform2fv(u.facing,this.facing);
    gl.uniform1i(u.visionActive,this.visionActive?1:0);
    const wCount=Math.min(8,(this.walls||[]).length);
    gl.uniform1i(u.wallCount,wCount);
    if(wCount>0){
      const flatW=new Float32Array(32);
      for(let i=0;i<wCount;i++)flatW.set(this.walls[i],i*4);
      gl.uniform4fv(u.walls,flatW);
    }
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,look?this.contactTextureFor(look.contact):this.atlas);gl.uniform1i(u.r277Contact,4);
    gl.uniform3fv(u.r277Sun,R277_SUN);
    const receiverOn=!!(look?.gridReceiver&&angled&&this.gridRestored);
    gl.uniform1i(u.gridReceiverOn,receiverOn);
    if(receiverOn)gl.uniform4fv(u.gridReceiver,look.gridReceiver);
    if(look)gl.uniform4fv(u.r277World,look.contact.bounds);
    const [detailA,detailB]=look?.details??[];
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,detailA?this.mapTextureFor(detailA.image,gl.TEXTURE5):this.atlas);gl.uniform1i(u.r277ReliefA,5);
    gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,detailB?this.mapTextureFor(detailB.image,gl.TEXTURE6):this.atlas);gl.uniform1i(u.r277ReliefB,6);
    if(detailA)gl.uniform4fv(u.r277ReliefBoxA,detailA.bounds);
    if(detailB)gl.uniform4fv(u.r277ReliefBoxB,detailB.bounds);
    gl.uniform2f(u.r277ReliefHeight,detailA?.height??0,detailB?.height??0);
    const weather=angled?look?.weather:null;
    gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,weather?this.mapTextureFor(weather.image,gl.TEXTURE7):this.atlas);
    gl.uniform1i(u.r277FacadeWeather,7);gl.uniform1i(u.r277WeatherSize,weather?.tileSize??0);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.atlas);gl.uniform1i(u.mapImage,3);
    gl.uniform2f(u.footRight,this.rig.right[0],this.rig.right[2]);
    for(const g of this.groups){
      if(!sceneLayerVisible(g,this))continue;
      gl.uniform1i(u.circuitLight,g.tiledSignal?1:0);
      const image=this.model.tiledAssets?.[g.tiledAsset];
      gl.uniform1i(u.mapImageMode,image?g.tiledTextureMode:0);
      gl.uniform1i(u.r277Material,look&&angled?g.tiledMaterial??0:0);
      if(image)gl.bindTexture(gl.TEXTURE_2D,this.mapTextureFor(image));
      const hasVC=!!(g.color&&g.color.length===g.pos.length);
      gl.uniform1i(u.vertexColor,hasVC);
      gl.uniform1i(u.matSlot,g.matSlot??-1);
      gl.uniform1i(u.terrainSurface,outdoorTerrain&&groundSurfaceName(g.name)?1:0);
      if(!hasVC)gl.uniform3fv(u.color,g.color);
      gl.bindVertexArray(g.gpu.vao);
      if(trace&&g.tiledCoverRuns){
        for(const [first,count,mark] of g.tiledCoverRuns){
          gl.stencilFunc(gl.ALWAYS,mark,1);
          gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,first*4);
        }
      }else{
        if(trace)gl.stencilFunc(gl.ALWAYS,receivesLocalTrace(g)?1:0,1);
        gl.drawElements(gl.TRIANGLES,g.gpu.count,gl.UNSIGNED_INT,0);
      }
    }
    if(this.dynamic){
      // Visible survivor and hostile silhouettes always clear the mark.
      if(trace)gl.stencilFunc(gl.ALWAYS,0,1);
      gl.uniform1i(u.mapImageMode,0);
      gl.uniform1i(u.r277Material,0);
      gl.uniform1i(u.circuitLight,0);
      gl.uniform1i(u.vertexColor,true);
      gl.uniform1i(u.matSlot,-2);
      gl.uniform1i(u.terrainSurface,0);
      gl.bindVertexArray(this.dynamic.vao);
      if(trace&&this.dynamicCover){
        for(const [first,count,mark] of this.dynamicCover){
          gl.stencilFunc(gl.ALWAYS,mark,1);
          gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,first*4);
        }
      }else gl.drawElements(gl.TRIANGLES,this.dynamic.count,gl.UNSIGNED_INT,0);
      if(trace){
        gl.useProgram(this.traceProgram);gl.uniformMatrix4fv(u.traceVP,false,this.rig.vp);
        gl.depthFunc(gl.GREATER);gl.depthMask(false);
        gl.stencilFunc(gl.EQUAL,1,1);gl.stencilOp(gl.KEEP,gl.KEEP,gl.ZERO);
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
        gl.drawElements(gl.TRIANGLES,trace.count,gl.UNSIGNED_INT,trace.first*4);
        gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);
      }
    }
    gl.bindVertexArray(null);this.error=gl.getError();
  }
}

// Apply the analytic rig's axes to the same orthographic view rendered by
// Three, rather than asking lookAt to recover a horizontal axis at the pole.
export function configureThreeCamera(camera,basis,rig,aspect){
  const halfHeight=rig.height/2, halfWidth=halfHeight*aspect;
  camera.left=-halfWidth;
  camera.right=halfWidth;
  camera.top=halfHeight;
  camera.bottom=-halfHeight;
  camera.near=1;
  camera.far=4000;
  camera.position.fromArray(rig.eye);
  const [rx,ry,rz]=rig.right,[ux,uy,uz]=rig.up,[bx,by,bz]=rig.back;
  camera.quaternion.setFromRotationMatrix(basis.set(rx,ux,bx,0,ry,uy,by,0,rz,uz,bz,0,0,0,0,1));
  camera.updateProjectionMatrix();
}

// Keep the optional Three renderer bound to the same world sample and native
// depth/lighting, without placing a second surface above the source terrain.
export function bindThreeGroundMaterial(material,texture,terrain){
  material.onBeforeCompile=shader=>{
    shader.uniforms.uTerrain={value:texture};
    shader.uniforms.uTerrainBounds={value:new THREE.Vector4(...terrain.bounds)};
    shader.uniforms.uTerrainHeight={value:new THREE.Vector2(...GROUND_HEIGHT_BAND)};
    shader.uniforms.uTerrainUp={value:GROUND_UP};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vTerrainPosition;\nvarying float vTerrainUp;')
      .replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvTerrainPosition=(modelMatrix*vec4(transformed,1.0)).xyz;\nvTerrainUp=normalize(mat3(modelMatrix)*normal).y;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 vTerrainPosition;
        varying float vTerrainUp;
        uniform sampler2D uTerrain;
        uniform vec4 uTerrainBounds;
        uniform vec2 uTerrainHeight;
        uniform float uTerrainUp;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(vTerrainUp>uTerrainUp&&vTerrainPosition.y>=uTerrainHeight.x&&vTerrainPosition.y<uTerrainHeight.y){
          vec2 terrainUV=(vTerrainPosition.xz-uTerrainBounds.xy)/(uTerrainBounds.zw-uTerrainBounds.xy);
          if(all(greaterThanEqual(terrainUV,vec2(0.)))&&all(lessThan(terrainUV,vec2(1.)))){
            vec4 terrainColor=texture2D(uTerrain,terrainUV);
            diffuseColor.rgb=mix(diffuseColor.rgb,pow(terrainColor.rgb,vec3(2.2)),terrainColor.a);
          }
        }`);
  };
  material.customProgramCacheKey=()=> 'ember-r277-ground-material';
  material.needsUpdate=true;
}

class ThreeRenderer{
  constructor(canvas,model,rig){const T=THREE;this.name='Three.js r'+T.REVISION;this.canvas=canvas;this.rig=rig;this.renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.scene=new T.Scene();this.scene.background=new T.Color('#29332e');this.camera=new T.OrthographicCamera();this.cameraBasis=new T.Matrix4();this.hemi=new T.HemisphereLight(0xe8e8d6,0x686d58,1.75);this.scene.add(this.hemi);this.sun=new T.DirectionalLight(0xfff0d2,2);this.sun.position.set(-360,650,660);this.sun.target.position.set(0,3,420);this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-370,right:370,bottom:-370,top:370,near:10,far:1500});this.sun.shadow.mapSize.set(2048,2048);this.sun.shadow.bias=-.0003;this.scene.add(this.sun,this.sun.target);this.staticGroup=new T.Group();this.scene.add(this.staticGroup);this.atlasData=decodeCaizhiAtlas();this.outdoorModel=model;this.setModel(model);this.dynamic=null;this.shadows=true;this.lightness=1;this.playerPos=[61,3.5,375];this.facing=[0,-1];this.visionActive=true;this.walls=[];}
  setModel(model){if(this.model===model)return;const T=THREE;for(const mesh of [...this.staticGroup.children]){this.staticGroup.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}for(const g of model.groups){const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(g.pos,3));geom.setAttribute('normal',new T.BufferAttribute(g.normal,3));geom.setIndex(new T.BufferAttribute(g.idx,1));const hasVC=!!(g.color&&g.color.length===g.pos.length);if(hasVC)geom.setAttribute('color',new T.BufferAttribute(g.color,3));const mesh=new T.Mesh(geom,g.tiledSignal==='north-watch'?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({color:hasVC?0xffffff:new T.Color().fromArray(g.color),vertexColors:hasVC,roughness:.88,side:T.DoubleSide}));mesh.castShadow=!(g.tiledSignal||g.tiledScenario);mesh.receiveShadow=true;mesh.userData.groundSurface=model===this.outdoorModel&&groundSurfaceName(g.name);mesh.userData.circuitGroup=g;if(this.terrain&&mesh.userData.groundSurface)bindThreeGroundMaterial(mesh.material,this.terrainTexture,this.terrain);this.staticGroup.add(mesh);}const c=model.center||[0,3,420];this.sun.position.set(c[0]-360,c[1]+647,c[2]+240);this.sun.target.position.fromArray(c);this.model=model;}
  setGroundMaterial(terrain){
    this.terrainTexture?.dispose();
    this.terrain=terrain;
    this.terrainTexture=new THREE.DataTexture(terrain.rgba,terrain.width,terrain.height);
    this.terrainTexture.minFilter=THREE.NearestFilter;
    this.terrainTexture.magFilter=THREE.NearestFilter;
    this.terrainTexture.needsUpdate=true;
    for(const mesh of this.staticGroup.children){
      if(mesh.userData.groundSurface)bindThreeGroundMaterial(mesh.material,this.terrainTexture,terrain);
    }
  }
  setDynamic(parts){const T=THREE;if(this.dynamic){this.scene.remove(this.dynamic);this.dynamic.geometry.dispose();this.dynamic.material.dispose()}const d=mergeParts(parts),g=new T.BufferGeometry();for(const [k,a]of[['position',d.pos],['normal',d.normal],['color',d.color]])g.setAttribute(k,new T.BufferAttribute(a,3));g.setIndex(new T.BufferAttribute(d.idx,1));this.dynamic=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.9}));this.dynamic.castShadow=true;this.scene.add(this.dynamic)}
  render(){const c=this.canvas,w=c.clientWidth,h=c.clientHeight;this.renderer.setSize(w,h,false);const r=this.rig;configureThreeCamera(this.camera,this.cameraBasis,r,w/h);for(const mesh of this.staticGroup.children){const group=mesh.userData.circuitGroup;if(group?.tiledSignal||group?.tiledScenario)mesh.visible=sceneLayerVisible(group,this);}const ln=this.lightness??1;if(this.hemi)this.hemi.intensity=1.75*Math.max(0.16,ln);this.sun.intensity=2*Math.max(0.08,ln);this.scene.background.setRGB(0.16*ln,0.20*ln,0.18*ln);this.renderer.shadowMap.enabled=this.shadows;this.renderer.render(this.scene,this.camera)}
}
function preferThree(){return Promise.resolve(false)}

// Untinted Tiled surfaces have a single lighting value per triangle.
// Use the same transfer curve for all 256 channel levels, once per light.
function surfaceRamp(light){
  const ramp=new Uint8Array(512);
  for(let i=0;i<256;i++){
    const v=Math.pow(i/255,2.2)*light;
    ramp[i]=Math.round(Math.min(1,Math.pow(v,1/2.2))*255);
    ramp[i+256]=Math.round(Math.min(1,Math.pow(v*.71,1/2.2))*255);
  }
  return ramp;
}

// Canvas equivalent of TRACE_FS. Low bit: the final depth winner accepts
// ink. High bit: the local mesh covered this sample. Iterate its small
// footprint only, not the whole screen and not a second actor draw.
function inkSurvivor(pixels,marks,samples,w,h){
  for(const i of samples){
    if(marks[i]!==3)continue;
    const x=i%w,y=h-1-Math.floor(i/w),a=((x+2*y)&3)===0?.28:.65;
    const old=pixels[i],r=Math.round((old&255)*(1-a)+.76*255*a);
    const g=Math.round(((old>>>8)&255)*(1-a)+.85*255*a);
    const b=Math.round(((old>>>16)&255)*(1-a)+.72*255*a);
    pixels[i]=(255<<24)|(b<<16)|(g<<8)|r;
  }
}

class SoftwareRenderer{
  constructor(canvas,model,rig){this.name='Canvas 3D / compatibility';this.mapPixels=new WeakMap();this.outdoorModel=model;this.model=model;this.canvas=canvas;this.rig=rig;this.ctx=canvas.getContext('2d',{alpha:false});this.groups=model.groups;this.shadows=true;this.lightness=1;this.dynamic=[];this.key='';this.error=0;this.staticPaints=0;this.faceCount=0;this.lightVP=lightMatrix(model);this.shadowSize=768;this.shadow=new Float32Array(this.shadowSize*this.shadowSize).fill(Infinity);this.atlasData=decodeCaizhiAtlas();this.playerPos=[61,3.5,375];this.facing=[0,-1];this.visionActive=true;this.walls=[];this.raster(this.groups,this.lightVP,this.shadowSize,this.shadowSize,this.shadow,null,true)}
  setModel(model){if(this.model===model)return;this.model=model;this.groups=model.groups;this.lightVP=lightMatrix(model);this.key='';this.shadow.fill(Infinity);this.raster(this.groups,this.lightVP,this.shadowSize,this.shadowSize,this.shadow,null,true);}
  mapTextureFor(image){
    if(this.mapPixels.has(image))return this.mapPixels.get(image);
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
    const context=c.getContext('2d',{willReadFrequently:true});
    context.drawImage(image,0,0);
    const texture={width:c.width,height:c.height,rgba:context.getImageData(0,0,c.width,c.height).data};
    this.mapPixels.set(image,texture);
    return texture;
  }
  setGroundMaterial(terrain){this.terrain=terrain;this.key=''}
  setDynamic(parts){this.dynamic=parts;this.localSurvivor=parts.find(g=>g.localSurvivor)}
  raster(groups,m,w,h,zbuf,pixels,depthOnly=false,marks=null,samples=null){
  const X=new Float64Array(3),Y=new Float64Array(3),Z=new Float64Array(3);
  const S=new Float64Array(3),T=new Float64Array(3),D=new Float64Array(3);
  const ramps=new Map();
  const outdoor=!depthOnly&&groups===this.groups&&this.model===this.outdoorModel;
  const localTerrain=outdoor?this.terrain:null;
  if(outdoor&&this.model.tiledLook&&this.rig.anglePreset!=='north'){
    this.screenView=tiledSoftwareView(groups,m,this.screenView);
    groups=this.screenView.groups;
  }
  let faces=0;const back=depthOnly?V3.unit([-360,647,240]):this.rig.back,sm=this.lightVP,ss=this.shadowSize,sd=this.shadow,px=this.playerPos[0],pz=this.playerPos[2],fx=this.facing[0],fz=this.facing[1];for(const g of groups){
  if(depthOnly?(g.tiledSignal||(g.tiledAsset&&!g.tiledCastShadow)||g.tiledView==='north'):!sceneLayerVisible(g,this))continue;
  const image=this.model.tiledAssets?.[g.tiledAsset],map=image?this.mapTextureFor(image):null;
  const p=g.pos,n=g.normal,ix=g.idx,col=g.color,uv=g.uv;
  // Rings and fans supply a triangle list; map meshes can reuse vertices.
  const count=ix?ix.length:p.length/3;
  const hero=samples&&g===this.localSurvivor;
  const runs=marks&&g.tiledCoverRuns;
  let run=0,receiver=outdoor?+receivesLocalTrace(g):+(!!g.friendlyCover&&!hero);
  for(let k=0;k<count;k+=3){
  if(runs&&k===runs[run]?.[0])receiver=runs[run++][2];
  const ia=ix?ix[k]:k,ib=ix?ix[k+1]:k+1,ic=ix?ix[k+2]:k+2;
  const a=ia*3,b=ib*3,c=ic*3,nx=n[a],ny=n[a+1],nz=n[a+2];
  if(!g.billboard&&nx*back[0]+ny*back[1]+nz*back[2]<-.0001)continue;
  for(let j=0;j<3;j++){
    const o=j===0?a:j===1?b:c,bo=g.billboard?.[o/3]??0;
    const x=p[o]+bo*this.rig.right[0],y=p[o+1],z=p[o+2]+bo*this.rig.right[2];
    X[j]=(m[0]*x+m[4]*y+m[8]*z+m[12]+1)*w*.5;
    Y[j]=(1-m[1]*x-m[5]*y-m[9]*z-m[13])*h*.5;
    Z[j]=m[2]*x+m[6]*y+m[10]*z+m[14];
    if(!depthOnly&&this.shadows){
      S[j]=(sm[0]*x+sm[4]*y+sm[8]*z+sm[12]+1)*ss*.5;
      T[j]=(1-sm[1]*x-sm[5]*y-sm[9]*z-sm[13])*ss*.5;
      D[j]=sm[2]*x+sm[6]*y+sm[10]*z+sm[14];
    }
  }
  const x0=Math.max(0,Math.ceil(Math.min(X[0],X[1],X[2])-.5)),x1=Math.min(w-1,Math.floor(Math.max(X[0],X[1],X[2])-.5));
  const y0=Math.max(0,Math.ceil(Math.min(Y[0],Y[1],Y[2])-.5)),y1=Math.min(h-1,Math.floor(Math.max(Y[0],Y[1],Y[2])-.5));
  if(x0>x1||y0>y1)continue;const area=(X[1]-X[0])*(Y[2]-Y[0])-(Y[1]-Y[0])*(X[2]-X[0]);if(Math.abs(area)<.05)continue;faces++;
  const ax=(Y[1]-Y[2])/area,ay=(X[2]-X[1])/area,bx=(Y[2]-Y[0])/area,by=(X[0]-X[2])/area;let wa=((X[1]-(x0+.5))*(Y[2]-(y0+.5))-(Y[1]-(y0+.5))*(X[2]-(x0+.5)))/area,wb=((X[2]-(x0+.5))*(Y[0]-(y0+.5))-(Y[2]-(y0+.5))*(X[0]-(x0+.5)))/area;
  const baseCol=col.length===p.length?[col[a],col[a+1],col[a+2]]:col;
  const material=groundTriangle(localTerrain,g.name,p,n,a,b,c)?localTerrain:null;
  let coneMult=1.0;
  if(!depthOnly&&this.visionActive){
    const vx=p[a]-px,vz=p[a+2]-pz,vd=Math.hypot(vx,vz);
    if(vd>5.2){const al=(vx*fx+vz*fz)/(vd*(Math.hypot(fx,fz)||1));if(al<-0.1)coneMult=0.68;}
  }
  const luminous=g.tiledSignal==='north-watch';
  const light=(luminous?.94:(.68+.12*Math.max(ny,0)+.65*Math.max(0,nx*-.48+ny*.82+nz*.31))*this.lightness)*coneMult,pack=(f,src=baseCol)=>{const rgb=src.map(v=>Math.round(Math.min(1,Math.pow(Math.max(0,v*light*f),1/2.2))*255));return(255<<24)|(rgb[2]<<16)|(rgb[1]<<8)|rgb[0]},lit=depthOnly||map?0:pack(1),shade=depthOnly||map||luminous?lit:pack(.71);
  let ramp;
  if(!depthOnly&&map&&g.tiledTextureMode===2){
    ramp=ramps.get(light);
    if(!ramp&&(x1-x0+1)*(y1-y0+1)>=1024){ramp=surfaceRamp(light);ramps.set(light,ramp);}
  }
  for(let y=y0;y<=y1;y++,wa+=ay,wb+=by){let a0=wa,b0=wb;for(let x=x0;x<=x1;x++,a0+=ax,b0+=bx){const cc=1-a0-b0;if(a0<-.000001||b0<-.000001||cc<-.000001)continue;const z=a0*Z[0]+b0*Z[1]+cc*Z[2],i=y*w+x;if(z>=zbuf[i]&&!hero)continue;
    let mapSample=-1;
    if(map){
      const ta=ia*2,tb=ib*2,tc=ic*2;
      const u=a0*uv[ta]+b0*uv[tb]+cc*uv[tc],v=a0*uv[ta+1]+b0*uv[tb+1]+cc*uv[tc+1];
      const sx=Math.max(0,Math.min(map.width-1,Math.floor(u*map.width))),sy=Math.max(0,Math.min(map.height-1,Math.floor(v*map.height)));
      mapSample=(sy*map.width+sx)*4;
      if(map.rgba[mapSample+3]<128)continue;
    }
    if(hero){
      // Honour alpha holes, equal-depth ties and visible front faces.
      if(z!==zbuf[i]&&!(marks[i]&2)){samples.push(i);marks[i]|=2}
      if(z>=zbuf[i])continue;
    }
    if(marks)marks[i]=(marks[i]&2)|receiver;
    zbuf[i]=z;if(depthOnly)continue;let shadowed=false;if(this.shadows){const sx=(a0*S[0]+b0*S[1]+cc*S[2])|0,sy=(a0*T[0]+b0*T[1]+cc*T[2])|0;if(sx>=0&&sx<ss&&sy>=0&&sy<ss&&a0*D[0]+b0*D[1]+cc*D[2]-.0017>sd[sy*ss+sx])shadowed=true}let color=shadowed?shade:lit;
    if(mapSample>=0){
      if(g.tiledTextureMode===1)color=(255<<24)|(map.rgba[mapSample+2]<<16)|(map.rgba[mapSample+1]<<8)|map.rgba[mapSample];
      else if(ramp){
        const offset=shadowed?256:0,data=map.rgba;
        color=(255<<24)|(ramp[offset+data[mapSample+2]]<<16)|(ramp[offset+data[mapSample+1]]<<8)|ramp[offset+data[mapSample]];
      }else color=pack(shadowed?.71:1,[0,1,2].map(j=>Math.pow(map.rgba[mapSample+j]/255,2.2)*(g.tiledTextureMode===3?a0*col[a+j]+b0*col[b+j]+cc*col[c+j]:1)));
    } else if(material){
      const xw=a0*p[a]+b0*p[b]+cc*p[c],zw=a0*p[a+2]+b0*p[b+2]+cc*p[c+2];
      const q=groundTexel(material,xw,zw);
      if(q>=0&&material.rgba[q+3]){
        const alpha=material.rgba[q+3]/255;
        const blended=baseCol.map((v,j)=>v*(1-alpha)+Math.pow(material.rgba[q+j]/255,2.2)*alpha);
        color=pack(shadowed?.71:1,blended);
      }
    }
    pixels[i]=color}}
  }}if(!depthOnly)this.faceCount=faces}
  render(){
    const c=this.canvas,w=c.clientWidth,h=Math.max(1,c.clientHeight);
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;this.rig.update();this.key=''}
    const key=[w,h,...this.rig.target,this.rig.yaw,this.rig.pitch,this.rig.height,this.lightness,this.shadows,!!this.gridRestored,northWatchStage(this)].join('|');
    if(key!==this.key){
      this.baseDepth=new Float32Array(w*h).fill(Infinity);
      this.baseImage=new ImageData(w,h);
      this.basePixels=new Uint32Array(this.baseImage.data.buffer);
      this.basePixels.fill(0xff2e3329);
      const cover=this.model===this.outdoorModel&&this.model.tiledLook&&
        Math.abs(this.rig.pitch-Math.PI/2)>=1e-7&&this.rig.height<480;
      if(!cover)this.cover=null;
      else if(this.cover?.base.length===w*h)this.cover.base.fill(0);
      else this.cover={base:new Uint8Array(w*h),frame:new Uint8Array(w*h),samples:[]};
      this.raster(this.groups,this.rig.vp,w,h,this.baseDepth,this.basePixels,false,this.cover?.base);
      this.key=key;this.staticPaints++;
    }
    const pixels=new Uint32Array(this.basePixels),depth=new Float32Array(this.baseDepth);
    const trace=this.localSurvivor&&this.cover;
    if(trace){trace.frame.set(trace.base);trace.samples.length=0}
    this.raster(this.dynamic,this.rig.vp,w,h,depth,pixels,false,trace?.frame,trace?.samples);
    if(trace)inkSurvivor(pixels,trace.frame,trace.samples,w,h);
    this.ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),w,h),0,0);
  }
}

export {V3,CameraRig,makeBox,parseModel,OfflineRenderer,ThreeRenderer,SoftwareRenderer,preferThree};
