<!-- base:start nestjs/coding-standards/references/english-api-surface.md sha256:41b5e739a9b85d52e7c072fe08edd41767bc53f9630adf9d92a2b457236257e5 -->
# English on the HTTP surface

This file covers only what is specific to a NestJS API:
the surface other systems bind to.

## Why the HTTP surface is stricter than the rest

A variable can be renamed in one commit. A route path, a query parameter or a body field is a
**published contract** — a client integration, a saved Postman collection, a partner's mapping
sheet. Renaming it is a breaking change that needs a new endpoint version. English on the first
commit is the only cheap moment.

## What it covers

- Route paths and path params — `reports/:reportId`, never `informes/:idInforme`.
- Query parameter names.
- Every request and response body field, at every nesting level.
- Swagger: `@ApiTags`, `@ApiOperation({ summary })`, every `description`, and every `example` /
  `examples` value on `@ApiProperty`. The example is what a client copies, so it is the value most
  likely to end up in somebody else's code.
- Kafka topic names, event type names and the keys inside an event payload — same reasoning: other
  services bind to them.

## Worked example

```ts
// Wrong — Spanish route, path param, body field and example
@Controller('informes')
class InformeController {
  @Post(':idInforme/firmar')
  sign(@Body() dto: FirmarInformeDto) {}
}

class FirmarInformeDto {
  @ApiProperty({ example: 'Informe firmado por el facultativo' })
  comentario: string;
}

// Right
@Controller('reports')
class ReportController {
  @Post(':reportId/sign')
  sign(@Body() dto: ReportSignDto) {}
}

class ReportSignDto {
  @ApiProperty({ example: 'Report signed by the clinician' })
  comment: string;
}
```

## The upstream-term exception, applied here

A regulatory or upstream term with no accurate English equivalent (`CIP`, `TSI`, an upstream field
named `historiaClinica`) is kept verbatim **at the boundary only**. The adapter that reads it maps
it to a domain name; it never reaches a DTO the platform publishes. See "Upstream and transport
vocabulary stays out of the domain" in the skill.
<!-- base:end -->
