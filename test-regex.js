const msg = "```html\n<!DOCTYPE html>\n<html></html>\n```";
const matches = [...msg.matchAll(/```(?:[a-zA-Z]*\n?)?([\s\S]*?)```/g)];
console.log(matches.length);
