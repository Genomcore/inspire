<!-- base:start nestjs/testing/references/entrypoint-e2e.md# sha256:7c40bb86b59eb8bcfd9d8befde823f5a5d910da7e368f2320820182545a20c0b -->
# E2E for entrypoints without an HTTP controller

The write-time bullets are in the skill. This file carries the file naming and the
worked shape.
<!-- base:end -->

**In INSPIRE:** a spec is named after the file it tests, keeping that file's kind
suffix — `<name>.consumer.e2e-spec.ts` for a consumer, `cronjob.service.e2e-spec.ts` for
the CronJob entrypoint — and lives where `## Layering` in [`SKILL.md`](../SKILL.md) puts
the module's tests.

<!-- base:start nestjs/testing/references/entrypoint-e2e.md#Why the HTTP suite does not cover them sha256:634dce80fd3c4caacb7bc1518e53f8bb7ba6a165321664448862ecab04f87a01 -->
## Why the HTTP suite does not cover them

A use case reached only through a Kafka consumer or a cron entrypoint has no controller, so nothing
in the e2e suite ever touches it. Its service has unit tests, and those prove the logic — not the
wiring: module registration, DI scope, payload deserialization, the real database write. Those are
exactly the things that break in production without a failing test.
<!-- base:end -->

<!-- base:start nestjs/testing/references/entrypoint-e2e.md#The shape sha256:be329253a89530c85373dd323fbf16f5664f9d0ab9ce33e43e10bc50e1a1df3b -->
## The shape

```typescript
describe('AlertConsumer (e2e)', () => {
  let app: INestApplication;
  let consumer: AlertConsumer;
  let producerSendMessage: MockInstance<Promise<void>>;

  beforeAll(async () => {
    app = await initApplication();
    consumer = app.get(AlertConsumer);                    // resolved from the container

    producerSendMessage = vi
      .spyOn(app.get(ProducerService), 'sendMessage')      // outbound Kafka is the boundary
      .mockResolvedValue();
  });

  it('should … ', async () => {
    // GIVEN
    const event = new ReceivedMessageCreatedEventMother().make({ projectId });

    // WHEN
    const result = await consumer.onMessageCreated(event); // exactly how the runtime calls it

    // THEN
    expect(result).toBeUndefined();

    expect(producerSendMessage).toHaveBeenCalledTimes(1);
    expect(producerSendMessage).toHaveBeenCalledWith({ topic: EmailTopic.SEND_DIRECT, message: expected });

    await expectAlertsInDb([mapAlertDomainToModel(alert)]);
  });
});
```

For a cron entrypoint the only difference is the WHEN: resolve the cron service and run the job the
way `main.cron-job.ts` selects it (`CRONJOB_NAME` / the job-type enum), never by waiting on a
schedule.
<!-- base:end -->
