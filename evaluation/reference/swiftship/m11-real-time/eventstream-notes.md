# Eventstream es_vans

- Source: custom endpoint `van_app`.
- Sign-in: Microsoft Entra (`az login`). The `.env` file holds only the namespace and the event hub name, and Git ignores it.
- Test run: `--run-id M11-L03 --seed 3 --max-events 200`.
- Data preview showed van pings with `route_id`, `shipment_id`, `status`, `ping_ts` and `sent_ts`.
