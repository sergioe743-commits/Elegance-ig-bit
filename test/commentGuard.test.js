const test = require("node:test");
const assert = require("node:assert/strict");
const g = require("../src/commentGuard");
const follower = {id:"f-1", username:"follower"};
const own = {id:"other-self-id", username:"DR.SERGIOQUINTERO"};
const root = (extra={}) => ({id:"c1",text:"¿Cuánto cuesta?",from:follower,...extra});
test("own account rejected by username even if id differs", () => {
  assert.equal(g.ownAuthor(own,"official-id"),true);
  assert.equal(g.findEligibleRoot([root({from:own})],"c1","official-id"),null);
});
test("new unanswered root eligible", () => assert.equal(g.findEligibleRoot([root()],"c1").id,"c1"));
test("already replied, even after 24 hours, blocked", () => assert.equal(g.findEligibleRoot([root({replies:{data:[{id:"old-reply",from:own}]}})],"c1"),null));
test("nested comment surfaced in list blocked", () => assert.equal(g.findEligibleRoot([root(),{id:"parent",from:{username:"other"},replies:{data:[root()]}}],"c1"),null));
test("later comment from same follower after prior reply blocked", () => assert.equal(g.findEligibleRoot([root(),root({id:"old",replies:{data:[{id:"old-reply",from:own}]}})],"c1"),null));
test("later comment from a different follower still eligible", () => assert.equal(g.findEligibleRoot([root(),root({id:"old",from:{id:"other",username:"other"},replies:{data:[{id:"old-reply",from:own}]}})],"c1").id,"c1"));
test("missing author or target fails closed", () => {
  assert.equal(g.findEligibleRoot([root({from:{id:"unknown"}})],"c1"),null);
  assert.equal(g.findEligibleRoot([],"c1"),null);
});
test("objections never result in private DM", () => {
  for(const text of ["¿Por qué siempre por privado?", "Dejad de responder", "No quiero que me enviéis mensajes por privado", "Otra vez por privado", "Ya me habéis respondido", "No me respondas"]) {
    assert.equal(g.complaint(text),true,text);
    assert.equal(g.requestsPrivateReply(text),false,text);
  }
});
test("ordinary price and info queries do not trigger unsolicited private reply", () => {
  for(const text of ["¿Cuánto cuesta?","Me interesa","Precio","¿Puedes darme información?","Envíame el precio"]) assert.equal(g.requestsPrivateReply(text),false,text);
});
test("explicit private request allowed", () => {
  for(const text of ["Envíame información por privado","Escríbeme por DM","Precio por privado","DM me"]) assert.equal(g.requestsPrivateReply(text),true,text);
});
test("scope uses normalized username plus post", () => assert.equal(g.scopeKey("m1","@Follower"),"m1:follower"));
