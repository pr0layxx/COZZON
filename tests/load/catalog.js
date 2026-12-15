import http from "k6/http";
import { check, sleep } from "k6";
export const options = {
  vus: 5,
  duration: "30s",
  thresholds: {
    http_req_duration: ["p(95)<300"],
    http_req_failed: ["rate<0.01"],
  },
};
export default function () {
  const r = http.get(__ENV.BASE_URL + "/api/v1/products?limit=20");
  check(r, { "catalog returned": (r) => r.status === 200 });
  sleep(2);
}
